import { useLocation, useNavigate } from 'react-router-dom';
import { PageShell } from '../components/layout/PageShell';
import { PortalRole, RoleAuthGate, RoleSession } from '../components/auth/RoleAuthGate';
import { useApp } from '../context/AppContext';

export function PortalLoginPage({ role }: { role: PortalRole }) {
  const { lang, sessions, loginRole, logoutRole } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || `/${role}`;

  const handleLogin = (s: RoleSession) => {
    loginRole(role, s);
    navigate(from, { replace: true });
  };

  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: `${role} Login` }]}>
      <RoleAuthGate
        portalRole={role}
        lang={lang}
        session={sessions[role] || null}
        onLogin={handleLogin}
        onLogout={() => logoutRole(role)}
      >
        <div />
      </RoleAuthGate>
    </PageShell>
  );
}
