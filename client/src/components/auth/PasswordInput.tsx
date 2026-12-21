import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  minLength?: number;
  required?: boolean;
  hint?: string;
}

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  minLength,
  required = true,
  hint,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-[#cde7e3]">
        {label}
      </label>
      <div className="relative flex items-center">
        <Lock
          className="pointer-events-none absolute left-3.5 w-4 h-4 text-[#7aa8a0]"
          aria-hidden="true"
        />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#6ff2cd]/25 bg-[#021917]/90 pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-[#7aa8a0] focus:border-[#6ff2cd] focus:outline-none focus:ring-1 focus:ring-[#6ff2cd]/40"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-3 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#7aa8a0] hover:text-[#6ff2cd] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6ff2cd]"
        >
          {visible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {hint && <p className="text-[11px] text-[#7aa8a0]">{hint}</p>}
    </div>
  );
}
