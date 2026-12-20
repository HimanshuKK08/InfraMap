import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as authApi from '../services/auth.js';
import {
  TOKEN_KEY,
  clearToken,
  getToken,
  onUnauthorized,
  setToken,
} from '../services/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// status: loading | signedIn | signedOut | error
// A signed-out session keeps its reason: "expired", "logout" or none.
export function AuthProvider({ children }) {
  const [session, setSession] = useState({
    status: getToken() ? 'loading' : 'signedOut',
  });

  // Loads the user with their current roles. Also used to pick up role changes.
  const refresh = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      const { user, memberships } = await authApi.getMe();
      if (getToken() === token) {
        setSession({ status: 'signedIn', user, memberships });
      }
    } catch (error) {
      // A rejected token is handled by onUnauthorized below.
      if (error.status === 401) return;
      setSession((current) =>
        current.status === 'signedIn' ? current : { status: 'error', error }
      );
    }
  }, []);

  useEffect(() => {
    onUnauthorized(() => {
      clearToken();
      setSession({ status: 'signedOut', reason: 'expired' });
    });
    // Follow sign-in and sign-out in other browser tabs.
    const followOtherTabs = ({ key }) => {
      if (key !== TOKEN_KEY && key !== null) return;
      setSession({ status: getToken() ? 'loading' : 'signedOut' });
      refresh();
    };
    window.addEventListener('storage', followOtherTabs);
    refresh();
    return () => window.removeEventListener('storage', followOtherTabs);
  }, [refresh]);

  const value = useMemo(() => {
    const startSession = async ({ token }) => {
      setToken(token);
      await refresh();
    };
    return {
      ...session,
      refresh,
      login: async (body) => startSession(await authApi.login(body)),
      register: async (body) => startSession(await authApi.register(body)),
      // The backend keeps no sessions, so deleting the token is what signs out.
      logout: () => {
        authApi.logout().catch(() => {});
        clearToken();
        setSession({ status: 'signedOut', reason: 'logout' });
      },
    };
  }, [session, refresh]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
