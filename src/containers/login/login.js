import React, { useState, useContext, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Context } from '../../contexts/AuthContext';
import imgfoot from '../../img/logreg/z6477485754611_927f4860679801e4a4dc44ff262ad957.jpg';
import imgside from '../../img/logreg/TGDD-540x270.png';
import facebookIcon from '../../img/logreg/facebook.png';
import styles from '../css/login/login.module.css';
import { login, account, loginWithGoogle } from '../../services/userService';

const Login = () => {
  const [stateInput, setStateInput] = useState({ user: '', pass: '', remember: false });
  const { loginContext } = useContext(Context);
  const [errorMessage, setErrorMessage] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

  // Tự động điền tài khoản Demo
  const handleFillDemo = () => {
    setStateInput((prev) => ({
      ...prev,
      user: 'demo',
      pass: '1234567890',
    }));
    setErrorMessage('');
  };

  const handleGoogleSignIn = useCallback(
    async (response) => {
      try {
        const { credential } = response;
        if (!credential || typeof credential !== 'string' || credential.split('.').length !== 3) {
            throw new Error('Invalid JWT format');
        }

        const payload = JSON.parse(decodeURIComponent(escape(atob(credential.split('.')[1]))));
        
        const googleId = payload.sub;
        const email = payload.email;
        const fullname = payload.name;

        const googleResponse = await loginWithGoogle(googleId, email, fullname);
        if (googleResponse.data.errCode !== 0) {
          setErrorMessage('Đăng nhập Google không thành công. Vui lòng thử lại!');
          return;
        }

        const accessToken = googleResponse.data.accessToken;

        loginContext({ accessToken }, true);

        const userResponse = await account();
        if (!userResponse.data || userResponse.data.errCode !== 0) {
          throw new Error('Invalid account data');
        }

        const userData = {
          username: userResponse.data.data.user,
          fullname: userResponse.data.data.fullname,
          avatar: userResponse.data.data.avatar,
          accessToken: accessToken
        };

        loginContext(userData, true);
        navigate('/');
      } catch (err) {
        console.error('Google login error:', err);
        setErrorMessage('Đăng nhập Google không thành công. Vui lòng thử lại!');
      }
    },
    [loginContext, navigate]
  );

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const initGoogleSdk = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleSignIn,
        });
        renderGoogleButton();
      }
    };

    if (window.google) {
      initGoogleSdk();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = initGoogleSdk;
      document.body.appendChild(script);
    }
  }, [GOOGLE_CLIENT_ID, handleGoogleSignIn]);

  const renderGoogleButton = () => {
    const buttonDiv = document.getElementById('googleSignInButton');
    if (buttonDiv) {
      const containerWidth = buttonDiv.parentElement.clientWidth || 360; 
      
      window.google.accounts.id.renderButton(buttonDiv, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'signin_with',
        width: containerWidth
      });
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    try {
      const items = await login(stateInput.user, stateInput.pass);
      
      if (!items.data || !items.data.accessToken) {
        setErrorMessage('Tài khoản, mật khẩu không chính xác hoặc đăng nhập không thành công!');
        return;
      }

      const accessToken = items.data.accessToken;

      loginContext({ accessToken }, stateInput.remember);

      const userResponse = await account();
      if (!userResponse.data || userResponse.data.errCode !== 0) {
         throw new Error('Invalid account data');
      }

      const userData = {
         username: userResponse.data.data.user,
         fullname: userResponse.data.data.fullname,
         avatar: userResponse.data.data.avatar,
         accessToken: accessToken
      };

      loginContext(userData, stateInput.remember);
      navigate('/');
    } catch (err) {
      console.error('Login error:', err);
      setErrorMessage('Tài khoản, mật khẩu không chính xác hoặc đăng nhập không thành công!');
    }
  };

  return (
    <>
      <div className={styles.containerLogin}>
        <div className="row w-100 align-items-center m-0">
          <div className="col-md-6 text-center d-none d-md-block">
            <img src={imgside} alt="Illustration" className={styles.leftSideImg} />
          </div>
          
          <div className="col-md-6 mx-auto">
            <div className={styles.rightSide}>
              <div className={`${styles.tabs} d-flex justify-content-center`}>
                <Link className={location.pathname === '/login' ? styles.active : ''} to="/login">ĐĂNG NHẬP</Link>
                <Link className={location.pathname === '/register' ? styles.active : ''} to="/register">ĐĂNG KÝ</Link>
              </div>

              {/* KHUNG HIỂN THỊ THÔNG TIN TÀI KHOẢN DEMO BỔ SUNG */}
              <div className={styles.demoBanner}>
                <div className={styles.demoTitle}>📌 Tài khoản trải nghiệm Demo</div>
                <div className={styles.demoDetails}>
                  <span>Tài khoản: <strong>demo</strong></span>
                  <span>Mật khẩu: <strong>1234567890</strong></span>
                </div>
                <button 
                  type="button" 
                  className={styles.autoFillBtn} 
                  onClick={handleFillDemo}
                >
                  Nhập nhanh tài khoản Demo
                </button>
              </div>

              <form onSubmit={handleLogin}>
                <div className="mb-3">
                  <input
                    type="text"
                    className={`form-control ${styles.formControl}`}
                    placeholder="Tên đăng nhập (VD: demo)"
                    value={stateInput.user}
                    required
                    onChange={(e) => setStateInput({ ...stateInput, user: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <input
                    type="password"
                    className={`form-control ${styles.formControl}`}
                    placeholder="Mật khẩu (VD: 1234567890)"
                    value={stateInput.pass}
                    required
                    onChange={(e) => setStateInput({ ...stateInput, pass: e.target.value })}
                  />
                </div>
                
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="rememberMe"
                      checked={stateInput.remember}
                      onChange={(e) => setStateInput({ ...stateInput, remember: e.target.checked })}
                    />
                    <label className="form-check-label" htmlFor="rememberMe" style={{fontSize: '14px'}}>Ghi nhớ</label>
                  </div>
                  <Link to="/forgot-password" className={styles.forgotPassword}>Quên mật khẩu?</Link>
                </div>

                <button type="submit" className={styles.loginBtn}>ĐĂNG NHẬP</button>
              </form>

              <div className={styles.socialContainer}>
                <p className="text-center text-muted mb-3" style={{fontSize: '14px'}}>Hoặc đăng nhập bằng</p>
                
                <div className={styles.socialButtons}>
                  <div id="googleSignInButton" className={styles.googleWrapper}></div>

                  <button type="button" className={styles.socialBtnFb} disabled>
                    <img src={facebookIcon} alt="Facebook" /> Đăng nhập bằng Facebook
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div className="alert alert-danger mt-3 py-2 text-center" style={{fontSize: '14px'}}>
                  {errorMessage}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className={styles.wave}>
        <img src={imgfoot} alt="Wave background" />
      </div>
    </>
  );
};

export default Login;