import { sql } from "../config/db.js";
import {
    permanentDeleteFolderHierarchy,
    restoreFolderHierarchy,
    softDeleteFolderHierarchy,
} from "../services/storageService.js";

export const createFolder = async (req, res) => {
    try {
        const { name, parent, parent_id } = req.body;
        const targetParent = parent_id ?? parent;

        if (!name?.trim()) {
            return res.status(400).json({ error: "Folder Name Is Required." });
        }

        let folderPath = [];
        if (targetParent) {
            const [parentFolder] = await sql`
            SELECT id, path FROM folders
            WHERE id = ${targetParent} AND owner_id = ${req.user.id} AND is_trashed = false`;

            if (!parentFolder) {
                return res
                    .status(404)
                    .json({ error: "Parent Folder Not Found." });
            }
            folderPath = [...(parentFolder.path || []), parentFolder.id];
        }

        const [existing] = await sql`
        SELECT id FROM folders
        WHERE name = ${name.trim()} AND parent_id IS NOT DISTINCT FROM ${targetParent || null} AND owner_id = ${req.user.id} AND is_trashed = false`;

        if (existing) {
            return res.status(400).json({
                error: "A Folder With This Name Already Exists Here.",
            });
        }

        const [folder] = await sql`
        INSERT INTO folders (name, parent_id, owner_id, path)
        VALUES (${name.trim()}, ${targetParent || null}, ${req.user.id}, ${folderPath}) RETURNING *`;

        return res.status(201).json({ folder });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const getFolders = async (req, res) => {
    try {
        const parent = req.query.parent_id ?? req.query.parent;
        const parentId = !parent || parent === "null" ? null : parent;

        const folders = await sql`
        SELECT * FROM folders
        WHERE owner_id = ${req.user.id} AND parent_id IS NOT DISTINCT FROM ${parentId} AND is_trashed = false ORDER BY name ASC`;

        return res.status(200).json({ folders });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const getFolderDetails = async (req, res) => {
    try {
        const [folder] = await sql`
        SELECT * FROM folders
        WHERE id = ${req.params.id} AND owner_id = ${req.user.id} AND is_trashed = false`;

        if (!folder) {
            return res.status(404).json({ error: "Folder Not Found." });
        }

        const ancestorIds = folder.path || [];
        const ancestors =
            ancestorIds.length > 0
                ? await sql`SELECT id, name FROM folders WHERE id = ANY(${ancestorIds}::uuid[])`
                : [];

        const ancestorMap = new Map(ancestors.map((a) => [a.id, a.name]));
        const breadcrumbs = [
            { id: null, name: "My Drive" },
            ...ancestorIds.map((aid) => ({
                id: aid,
                name: ancestorMap.get(aid) ?? "",
            })),
            { id: folder.id, name: folder.name },
        ];

        return res.status(200).json({ folder, breadcrumbs });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const renameFolder = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name?.trim()) {
            return res.status(400).json({ error: "Folder Name Is Required." });
        }

        const [folder] =
            await sql`UPDATE folders SET name = ${name.trim()}, updated_at = NOW() WHERE id = ${req.params.id} AND owner_id = ${req.user.id} AND is_trashed = false RETURNING *`;

        if (!folder) {
            return res.status(404).json({ error: "Folder Not Found." });
        }

        return res.status(200).json({ folder });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const moveFolder = async (req, res) => {
    try {
        const targetParent = req.body.target_parent ?? req.body.targetParent;
        const folderId = req.params.id;

        if (targetParent === folderId) {
            return res
                .status(400)
                .json({ error: "Cannot Move Folder Into Itself." });
        }

        const [folder] = await sql`
         SELECT * FROM folders
         WHERE id = ${folderId} AND owner_id = ${req.user.id} AND is_trashed = false`;

        if (!folder) {
            return res.status(404).json({ error: "Folder Not Found." });
        }

        let newPath = [];
        if (targetParent) {
            const [targetFolder] = await sql`
            SELECT * FROM folders
            WHERE id = ${targetParent} AND owner_id = ${req.user.id} AND is_trashed = false`;

            if (!targetFolder) {
                return res
                    .status(404)
                    .json({ error: "Target Folder Not Found." });
            }

            const targetPath = targetFolder.path || [];

            if (targetPath.includes(folderId)) {
                return res.status(400).json({
                    error: "Cannot Move Folder Into One Of Its Subfolders.",
                });
            }

            newPath = [...targetPath, targetFolder.id];
        }

        await sql`
            UPDATE folders
            SET parent_id = ${targetParent || null}, path = ${newPath}, updated_at = NOW()
            WHERE id = ${folderId}`;

        const descendants = await sql`
            SELECT id, path FROM folders
            WHERE ${folderId} = ANY(path::text[]) AND owner_id = ${req.user.id}`;

        if (descendants.length > 0) {
            await Promise.all(
                descendants.map((desc) => {
                    const folderIndex = desc.path.findIndex(
                        (p) => p === folderId,
                    );
                    const subPath =
                        folderIndex !== -1
                            ? desc.path.slice(folderIndex + 1)
                            : [];
                    const updatedPath = [...newPath, folderId, ...subPath];
                    return sql`
                       UPDATE folders SET path = ${updatedPath}, updated_at = NOW()
                       WHERE id = ${desc.id}`;
                }),
            );
        }

        const [updated] =
            await sql`SELECT * FROM folders WHERE id = ${folderId}`;
        return res.status(200).json({ folder: updated });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const softDeleteFolder = async (req, res) => {
    try {
        const [folder] = await sql`SELECT id FROM folders
        WHERE id = ${req.params.id} AND owner_id = ${req.user.id} AND is_trashed = false`;

        if (!folder) {
            return res.status(404).json({ error: "Folder Not Found." });
        }

        await softDeleteFolderHierarchy(folder.id, req.user.id);
        return res.status(200).json({ message: "Folder Moved To Trash." });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const restoreFolder = async (req, res) => {
    try {
        const [folder] = await sql`SELECT id FROM folders
        WHERE id = ${req.params.id} AND owner_id = ${req.user.id} AND is_trashed = true`;

        if (!folder) {
            return res
                .status(404)
                .json({ error: "Folder Not Found In Trash." });
        }

        await restoreFolderHierarchy(folder.id, req.user.id);
        return res.status(200).json({ message: "Folder Restored From Trash." });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const permanentDeleteFolder = async (req, res) => {
    try {
        const [folder] = await sql`SELECT id FROM folders
        WHERE id = ${req.params.id} AND owner_id = ${req.user.id} AND is_trashed = true`;

        if (!folder) {
            return res.status(404).json({ error: "Folder Not Found." });
        }

        await permanentDeleteFolderHierarchy(folder.id, req.user.id);
        return res.status(200).json({ message: "Folder Permanently Deleted." });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
