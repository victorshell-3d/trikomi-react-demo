/* eslint-disable */
const localAuth = {
  user: { id: 1, name: 'Local User', email: 'local@localhost' },
  token: 'local-token',
  loading: false,
  login: async () => ({ token: 'local-token', user: localAuth.user }),
  register: async () => ({ token: 'local-token', user: localAuth.user }),
  logout: async () => {},
  isAuthenticated: () => true,
};

export const AuthProvider = ({ children }) => children;

export const useAuth = () => localAuth;
