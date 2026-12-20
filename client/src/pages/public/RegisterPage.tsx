import { useRef } from 'react';
import { useAuthTabTransition } from '../../animations/auth';
import { AuthTabs } from '../../components/auth/AuthTabs';
import { RegisterForm } from '../../components/auth/RegisterForm';

export function RegisterPage() {
  const panelRef = useRef<HTMLDivElement>(null);
  useAuthTabTransition(panelRef, 'register');

  return (
    <div className="space-y-6">
      <AuthTabs active="register" />
      <div ref={panelRef}>
        <RegisterForm />
      </div>
    </div>
  );
}
