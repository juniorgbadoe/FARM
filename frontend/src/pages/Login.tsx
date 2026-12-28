import { useState, type FormEvent } from 'react';
import { Egg, Eye, EyeOff, Syringe, WifiOff } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { errorMessage } from '../config/api';
import { useAuth } from '../hooks/useAuth';

const highlights = [
  {
    icon: WifiOff,
    title: 'Saisie hors ligne',
    text: 'Vos données restent sur l’appareil et se synchronisent au retour du réseau.'
  },
  {
    icon: Egg,
    title: 'Lots & bâtiments',
    text: 'Effectif, densité, âge et poids moyen en un coup d’œil.'
  },
  {
    icon: Syringe,
    title: 'Calendrier vaccinal',
    text: 'La prophylaxie Goliath planifiée automatiquement pour chaque lot.'
  }
];

export function Login() {
  const { user, login, register } = useAuth();
  const [mode, setMode] = useState<'connexion' | 'compte'>('connexion');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submitLogin(nextEmail: string, nextPassword: string) {
    setError('');
    setLoading(true);
    try {
      await login(nextEmail, nextPassword);
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Renseignez votre e-mail et votre mot de passe.');
      return;
    }

    if (mode === 'connexion') {
      await submitLogin(email, password);
      return;
    }

    setLoading(true);
    try {
      await register({
        email,
        password,
        name,
        farmName: farmName.trim() || undefined
      });
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-visual-top">
          <div className="brand-mark large">MP</div>
          <div className="login-lockup">
            <strong>Ma Ferme</strong>
            <span>Ma Passion</span>
          </div>
        </div>

        <div className="login-promise">
          <Badge tone="success">Pensé pour le terrain</Badge>
          <h1>Votre élevage, clair même hors ligne.</h1>
          <p>Les données essentielles de vos lots, accessibles en un regard.</p>
        </div>

        <ul className="login-features">
          {highlights.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className="login-feature-icon">
                <Icon size={16} />
              </span>
              <div>
                <strong>{title}</strong>
                <small>{text}</small>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="auth-copy">
            <span>Bienvenue</span>
            <h2>{mode === 'connexion' ? 'Retrouvez votre ferme' : 'Créez votre espace'}</h2>
            <p>Simple, rapide et fiable, même sans réseau.</p>
          </div>

          <div className="segmented auth-tabs">
            <button
              type="button"
              className={mode === 'connexion' ? 'active' : ''}
              onClick={() => {
                setMode('connexion');
                setError('');
              }}
            >
              Connexion
            </button>
            <button
              type="button"
              className={mode === 'compte' ? 'active' : ''}
              onClick={() => {
                setMode('compte');
                setError('');
              }}
            >
              Créer un compte
            </button>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {mode === 'compte' ? (
              <>
                <Field
                  label="Nom complet"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Votre nom"
                  autoComplete="name"
                  required
                  minLength={2}
                />
                <Field
                  label="Nom de la ferme"
                  value={farmName}
                  onChange={(event) => setFarmName(event.target.value)}
                  placeholder="Ex. Ferme du Soleil"
                />
              </>
            ) : null}

            <Field
              label="E-mail"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="vous@exemple.fr"
              autoComplete="email"
              required
            />

            <label className={`field ${error ? 'field-error' : ''}`}>
              <span className="field-label">Mot de passe</span>
              <span className="field-control">
                <input
                  value={password}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="8 caractères minimum"
                  autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'}
                  aria-invalid={Boolean(error)}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError('');
                  }}
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  className="inline-icon"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </span>
              {error ? (
                <span className="field-message error" role="alert">
                  {error}
                </span>
              ) : null}
            </label>

            <Button type="submit" loading={loading} className="login-submit">
              {mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}
            </Button>

            {import.meta.env.DEV ? (
              <>
                <div className="demo-divider">
                  <span>Démonstration</span>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  icon={Egg}
                  loading={loading}
                  onClick={() => void submitLogin('demo@goliath.local', 'changeme123')}
                >
                  Utiliser le compte démo
                </Button>
              </>
            ) : null}
          </form>

          <p className="login-footnote">
            Vos données restent sur l’appareil jusqu’à leur synchronisation sécurisée.
          </p>
        </div>
      </section>
    </main>
  );
}
