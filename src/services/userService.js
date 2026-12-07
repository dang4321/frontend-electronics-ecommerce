import axios from 'axios';
import CryptoJS from 'crypto-js';

const API_URL = process.env.REACT_APP_BACKEND_URL;
const SECRET_KEY = process.env.REACT_APP_STORAGE_SECRET; 

// Tăng thời gian chờ mặc định lên 60 giây để xử lý Cold Start từ Render Free
axios.defaults.timeout = 60000;

// Giải mã lấy access token từ Local/Session Storage
export const getAccessToken = () => {
    const userData = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (!userData) return null;
    try {
        const bytes = CryptoJS.AES.decrypt(userData, SECRET_KEY);
        const decryptedStr = bytes.toString(CryptoJS.enc.Utf8);
        if (!decryptedStr) return null;

        const user = JSON.parse(decryptedStr);
        return user?.accessToken || null;
    } catch (err) {
        console.error('Lỗi giải mã token từ storage:', err);
        return null;
    }
};

let isRefreshing = false;
let failedQueue = [];
let navigateRef = null;
let logoutContextRef = null;
let isInterceptorSetup = false;

const processQueue = (error, token = null) => {
    failedQueue.forEach((prom) => {
        if (token) prom.resolve(token);
        else prom.reject(error);
    });
    failedQueue = [];
};

export const setupAxiosInterceptors = (navigate, logoutContext) => {
    if (navigate) navigateRef = navigate;
    if (logoutContext) logoutContextRef = logoutContext;

    // Ngăn đính kèm trùng lặp interceptor khi App re-render
    if (isInterceptorSetup) return;
    isInterceptorSetup = true;

    // REQUEST INTERCEPTOR: Tự động gắn Token vào Header
    axios.interceptors.request.use(
        (config) => {
            const token = getAccessToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
            return config;
        },
        (error) => Promise.reject(error)
    );

    // RESPONSE INTERCEPTOR: Tự động refresh token khi gặp 401
    axios.interceptors.response.use(
        (response) => response,
        async (error) => {
            const originalRequest = error.config;
            
            if (
                error.response &&
                error.response.status === 401 &&
                !originalRequest._retry &&
                !originalRequest.url.includes('/login') &&
                !originalRequest.url.includes('/refresh-token') 
            ) {
                originalRequest._retry = true;

                if (isRefreshing) {
                    return new Promise((resolve, reject) => {
                        failedQueue.push({ resolve, reject });
                    })
                        .then((token) => {
                            originalRequest.headers.Authorization = `Bearer ${token}`;
                            return axios(originalRequest);
                        })
                        .catch((err) => Promise.reject(err));
                }

                isRefreshing = true;
                try {
                    const response = await axios.get(`${API_URL}/api/v1/refresh-token`, {
                        withCredentials: true,
                    });
                    
                    const { accessToken } = response.data;
                    
                    const userData = localStorage.getItem('user') || sessionStorage.getItem('user');
                    if (userData) {
                        const bytes = CryptoJS.AES.decrypt(userData, SECRET_KEY);
                        const user = JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
                        
                        const updatedUser = { ...user, accessToken, auth: true };
                        const storage = localStorage.getItem('user') ? localStorage : sessionStorage;
                        storage.setItem('user', CryptoJS.AES.encrypt(JSON.stringify(updatedUser), SECRET_KEY).toString());
                    }

                    processQueue(null, accessToken);
                    originalRequest.headers.Authorization = `Bearer ${accessToken}`;
                    
                    return axios(originalRequest);
                } catch (refreshError) {
                    processQueue(refreshError, null);
                    
                    // CHỈ xóa session khi server trả 401 hoặc 403 (Token hết hạn/không hợp lệ)
                    // Nếu lỗi timeout, network error, 502/504 -> Giữ nguyên session
                    const status = refreshError.response?.status;
                    if (status === 401 || status === 403) {
                        if (logoutContextRef) logoutContextRef();
                        else {
                            localStorage.removeItem('user');
                            sessionStorage.removeItem('user');
                        }

                        if (navigateRef) navigateRef('/login');
                        else window.location.href = '/login';
                    } else {
                        console.warn('Lỗi kết nối hoặc Render đang khởi động lại (Cold Start). Giữ nguyên phiên đăng nhập.');
                    }

                    return Promise.reject(refreshError);
                } finally {
                    isRefreshing = false;
                }
            }
            return Promise.reject(error);
        }
    );
};

// Kích hoạt Interceptor ngay khi import file
setupAxiosInterceptors();

const login = async (username, password) => {
    return await axios.post(`${API_URL}/api/v1/login`, { username, password }, { withCredentials: true });
};

const logout = async () => {
    return await axios.get(`${API_URL}/api/v1/logout`, { withCredentials: true });
};

const account = async () => {
    return await axios.get(`${API_URL}/api/v1/account`, { withCredentials: true });
};

const loginWithGoogle = async (googleId, email, fullname) => {
    return await axios.post(`${API_URL}/api/v1/google`, { googleId, email, fullname }, { withCredentials: true });
};

export { login, logout, account, loginWithGoogle };