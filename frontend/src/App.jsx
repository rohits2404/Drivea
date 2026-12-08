import React from "react";
import { Toaster } from "react-hot-toast";
import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";
import Drive from "./pages/Drive";
import SharedFile from "./pages/SharedFile";
import SharedWithMe from "./pages/SharedWithMe";
import Trash from "./pages/Trash";

const App = () => {
    return (
        <>
            <Toaster position="bottom-right" />
            <Routes>
                <Route path="/login" element={<Login mode="login" />} />
                <Route path="/register" element={<Login mode="register" />} />
                <Route path="/s/:token" element={<SharedWithMe />} />

                <Route element={<ProtectedRoute />}>
                    <Route element={<DashboardLayout />}>
                        <Route path="/" element={<Drive />} />
                        <Route path="/drive/:folderId" element={<Drive />} />
                        <Route path="/shared" element={<SharedFile />} />
                        <Route path="/trash" element={<Trash />} />
                    </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </>
    );
};

export default App;
