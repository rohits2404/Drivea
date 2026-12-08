import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import toast from "react-hot-toast";
import api from "../config/api";

const AppContext = createContext();

const getErrMsg = (err, fallback) => err.response?.data?.error || fallback;

export const AppProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        try {
            const { data } = await api.get("/api/auth/me");
            setUser(data.user);
            return data.user;
        } catch (error) {
            setUser(null);
            return null;
        }
    }, []);

    useEffect(() => {
        refreshUser().finally(() => setIsLoading(false));
    }, [refreshUser]);

    const authAction = async (requestFn, successMsg, errorFallback) => {
        try {
            const { data } = await requestFn();
            setUser(data.user);

            if (successMsg) {
                toast.success(successMsg);
            }

            return true;
        } catch (error) {
            toast.error(getErrMsg(error, errorFallback));
            return false;
        }
    };

    const login = (email, password) => {
        return authAction(
            () => api.post("/api/auth/login", { email, password }),
            "Welcome Back!",
            "Login Failed",
        );
    };

    const register = (name, email, password) => {
        return authAction(
            () => api.post("/api/auth/register", { name, email, password }),
            "Account Created Successfully!",
            "Registration Failed",
        );
    };

    const logout = async () => {
        try {
            await api.post("/api/auth/logout");
            setUser(null);
            toast.success("Logged Out");
        } catch (error) {
            toast.error("Logout Error");
        }
    };

    const value = {
        user,
        setUser,
        login,
        register,
        logout,
        isLoading,
        isAuthenticated: !!user,
        refreshUser,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => useContext(AppContext);
