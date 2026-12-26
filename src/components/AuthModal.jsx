import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMarkIcon, CloseIcon } from './Icons.jsx';

export default function AuthModal({ isOpen, initialMode = 'login', onClose }) {
  const { signIn, signUp, isSupabaseConfigured } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setSuccessMsg(null);
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!email.trim() || !password) {
      setError('Preencha e-mail e senha.');
      return;
    }

    if (mode === 'register' && password.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn({ email, password });
        onClose();
      } else {
        const res = await signUp({ email, password, displayName });
        if (res.needsEmailConfirmation) {
          setSuccessMsg(
            'Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme-o e depois faça login.'
          );
          setMode('login');
          setPassword('');
        } else {
          onClose();
        }
      }
    } catch (err) {
      setError(err.message || 'Erro ao autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Entrar na conta' : 'Criar conta'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel auth-modal-panel">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <BrandMarkIcon size={38} />
            <div>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>
                {mode === 'login' ? 'Entrar no Esports Viewer' : 'Criar sua conta grátis'}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Salve seus times favoritos na nuvem e receba alertas de partidas.
              </p>
            </div>
          </div>

          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
            >
              Criar Conta
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="form-alert form-alert-error">
              O sistema de contas está temporariamente indisponível. Tente novamente em instantes.
            </div>
          )}

          {error && (
            <div className="form-alert form-alert-error" role="alert">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="form-alert form-alert-success" role="status">
              {successMsg}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <label className="form-field">
                <span>Nickname / Nome de exibição</span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ex: PedroGG"
                  autoComplete="nickname"
                />
              </label>
            )}

            <label className="form-field">
              <span>E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="form-field">
              <span>Senha</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Sua senha'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                minLength={6}
              />
            </label>

            <button
              type="submit"
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '11px 18px' }}
              disabled={submitting || !isSupabaseConfigured}
            >
              {submitting
                ? 'Aguarde...'
                : mode === 'login'
                  ? 'Entrar'
                  : 'Cadastrar e Vincular Meus Times'}
            </button>
          </form>

          <p className="auth-footnote">
            Seus times favoritados antes do login serão migrados automaticamente para o seu perfil.
          </p>
        </div>
      </div>
    </div>
  );
}
