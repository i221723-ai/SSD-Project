/**
 * Session Timeout Manager
 * Handles inactivity detection and automatic re-authentication
 */

const SESSION_TIMEOUT_MS = 60 * 60 * 1000; // 1 hour = JWT expiration
const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes of inactivity = logout
const WARNING_TIME_MS = 5 * 60 * 1000; // Warn user 5 minutes before timeout

class SessionTimeoutManager {
  constructor() {
    this.inactivityTimer = null;
    this.warningTimer = null;
    this.isWarned = false;
    this.onInactivityWarning = null;
    this.onSessionTimeout = null;
    this.onSessionExpired = null;
    this.lastActivityTime = Date.now();
    this.sessionStartTime = Date.now();
  }

  /**
   * Initialize session timeout management
   */
  init(callbacks = {}) {
    this.onInactivityWarning = callbacks.onInactivityWarning || (() => {});
    this.onSessionTimeout = callbacks.onSessionTimeout || (() => {});
    this.onSessionExpired = callbacks.onSessionExpired || (() => {});

    // Track user activity
    this.setupActivityTracking();

    // Setup inactivity timeout
    this.setupInactivityTimeout();

    // Setup session expiration timeout
    this.setupSessionExpirationTimeout();

    console.log('✅ Session timeout manager initialized');
  }

  /**
   * Track user activity to prevent inactivity timeout
   */
  setupActivityTracking() {
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];

    const handleActivity = () => {
      this.lastActivityTime = Date.now();
      this.isWarned = false;

      // Reset inactivity warning
      if (this.warningTimer) {
        clearTimeout(this.warningTimer);
        this.warningTimer = null;
      }

      // Reset inactivity timeout
      if (this.inactivityTimer) {
        clearTimeout(this.inactivityTimer);
      }
      this.setupInactivityTimeout();
    };

    events.forEach(event => {
      document.addEventListener(event, handleActivity, true);
    });
  }

  /**
   * Setup inactivity timeout (logs out user after 15 minutes with no activity)
   */
  setupInactivityTimeout() {
    // Warn user 5 minutes before timeout
    this.warningTimer = setTimeout(() => {
      if (!this.isWarned) {
        this.isWarned = true;
        this.onInactivityWarning({
          message: 'Your session will expire in 5 minutes due to inactivity',
          remainingTime: 300 // 5 minutes in seconds
        });
      }
    }, INACTIVITY_TIMEOUT_MS - WARNING_TIME_MS);

    // Logout after total inactivity timeout
    this.inactivityTimer = setTimeout(() => {
      this.handleInactivityTimeout();
    }, INACTIVITY_TIMEOUT_MS);
  }

  /**
   * Setup session expiration timeout (force logout when JWT expires)
   */
  setupSessionExpirationTimeout() {
    setTimeout(() => {
      // Check if token is still valid
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const decoded = JSON.parse(atob(token.split('.')[1]));
          const expiresIn = (decoded.exp * 1000) - Date.now();

          if (expiresIn <= 0) {
            this.handleSessionExpired();
          }
        } catch (err) {
          console.error('Error decoding token:', err);
        }
      }
    }, SESSION_TIMEOUT_MS);
  }

  /**
   * Handle inactivity timeout
   */
  handleInactivityTimeout() {
    console.warn('⚠️  Session timeout due to inactivity');
    this.onSessionTimeout({
      reason: 'inactivity',
      message: 'Your session has expired due to inactivity'
    });
    this.logout();
  }

  /**
   * Handle session expiration
   */
  handleSessionExpired() {
    console.warn('⚠️  Session expired - JWT token expired');
    this.onSessionExpired({
      reason: 'token_expired',
      message: 'Your session has expired. Please login again.'
    });
    this.logout();
  }

  /**
   * Logout user
   */
  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    this.clearTimers();
    window.location.href = '/login';
  }

  /**
   * Refresh token before expiration
   */
  async refreshToken() {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': localStorage.getItem('csrfToken')
        },
        credentials: 'include',
        body: JSON.stringify({ refreshToken })
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const data = await response.json();
      localStorage.setItem('token', data.token);
      localStorage.setItem('refreshToken', data.refreshToken);

      console.log('✅ Token refreshed successfully');
      return true;
    } catch (err) {
      console.error('❌ Token refresh failed:', err);
      this.logout();
      return false;
    }
  }

  /**
   * Clear all timers
   */
  clearTimers() {
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }
  }

  /**
   * Destroy the session manager
   */
  destroy() {
    this.clearTimers();
    console.log('✅ Session timeout manager destroyed');
  }

  /**
   * Get remaining session time
   */
  getRemainingSessionTime() {
    const sessionAge = Date.now() - this.sessionStartTime;
    const remainingTime = Math.max(0, SESSION_TIMEOUT_MS - sessionAge);
    return {
      total: SESSION_TIMEOUT_MS,
      remaining: remainingTime,
      remainingMinutes: Math.floor(remainingTime / 60000),
      remainingSeconds: Math.floor((remainingTime % 60000) / 1000)
    };
  }

  /**
   * Get remaining inactivity time
   */
  getRemainingInactivityTime() {
    const inactivityAge = Date.now() - this.lastActivityTime;
    const remainingTime = Math.max(0, INACTIVITY_TIMEOUT_MS - inactivityAge);
    return {
      total: INACTIVITY_TIMEOUT_MS,
      remaining: remainingTime,
      remainingMinutes: Math.floor(remainingTime / 60000),
      remainingSeconds: Math.floor((remainingTime % 60000) / 1000)
    };
  }
}

export default new SessionTimeoutManager();
