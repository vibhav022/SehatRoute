import { useRef } from 'react';
import { useAuthTabTransition } from '../../animations/auth';
import { AuthTabs } from '../../components/auth/AuthTabs';
import { LoginForm } from '../../components/auth/LoginForm';

export function LoginPage() {
  const panelRef = useRef<HTMLDivElement>(null);
  useAuthTabTransition(panelRef, 'login');

  return (
    <div className="space-y-6">
      <AuthTabs active="login" />
      <div ref={panelRef}>
        <LoginForm />
      </div>
    </div>
  );
}
