import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Eye,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  Sprout,
  Sun,
  Warehouse,
  Wifi,
  WifiOff
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROLE_LABELS, translate } from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionTitle } from '../components/ui/SectionTitle';
import { Sheet } from '../components/ui/Sheet';
import { Switch } from '../components/ui/Switch';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useAuth } from '../hooks/useAuth';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { useSync } from '../hooks/useSync';
import { useTheme, type ThemePreference } from '../hooks/useTheme';
import { createFarm } from '../services/farmRepository';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia('(display-mode: standalone)').matches || iosStandalone;
}

export function Settings() {
  const { user, logout, refreshUser } = useAuth();
  const { farms, farmId, setFarmId } = useSelectedFarm();
  const { online, pending, syncing, lastSync, syncNow } = useSync();
  const { theme, setTheme, highContrast, setHighContrast } = useTheme();
  const { notify } = useToast();

  const [farmSheet, setFarmSheet] = useState(false);
  const [logoutSheet, setLogoutSheet] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  async function handleCreateFarm(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const farm = await createFarm(name.trim());
      await refreshUser();
      setFarmId(farm.id);
      setName('');
      setFarmSheet(false);
      notify('Ferme créée', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setCreating(false);
    }
  }

  async function handleInstall() {
    if (isStandalone()) {
      notify('L’application est déjà installée.', 'info');
      return;
    }
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      notify(
        choice.outcome === 'accepted' ? 'Application installée' : 'Installation annulée',
        choice.outcome === 'accepted' ? 'success' : 'info'
      );
      return;
    }
    if (isIOS) {
      notify('Dans Safari : bouton Partager, puis « Sur l’écran d’accueil ».', 'info');
      return;
    }
    notify('Ouvrez le menu du navigateur, puis « Installer l’application ».', 'info');
  }

  return (
    <>
      <PageHeader title="Réglages" subtitle="Votre compte et vos préférences" />

      <section className="settings-section">
        <SectionTitle eyebrow="Compte" title="Profil" />
        <div className="profile-card">
          <div className="avatar">{initials(user?.name ?? 'MP')}</div>
          <div>
            <strong>{user?.name ?? 'Éleveur'}</strong>
            <span>{user?.email}</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Ouvrir le profil"
            onClick={() => notify('Modification du profil bientôt disponible')}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </section>

      <section className="settings-section">
        <SectionTitle
          eyebrow="Accès"
          title="Fermes"
          action={
            <button type="button" className="text-btn" onClick={() => setFarmSheet(true)}>
              Ajouter <Plus size={15} />
            </button>
          }
        />
        <div className="setting-card">
          {farms.map((farm) => (
            <button
              type="button"
              key={farm.id}
              className={`setting-row ${farm.id === farmId ? '' : 'subdued'}`}
              onClick={() => setFarmId(farm.id)}
            >
              <span className={`setting-icon ${farm.id === farmId ? 'success' : ''}`}>
                {farm.id === farmId ? <Sprout size={20} /> : <Warehouse size={20} />}
              </span>
              <div>
                <strong>{farm.name}</strong>
                <span>{farm.id === farmId ? 'Ferme active' : 'Appuyer pour activer'}</span>
              </div>
              <Badge tone={farm.id === farmId ? 'success' : 'neutral'}>
                {translate(ROLE_LABELS, farm.role)}
              </Badge>
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <SectionTitle eyebrow="Terrain" title="Réseau & synchronisation" />
        <div className="setting-card">
          <div className="setting-row">
            <span className={`setting-icon ${online ? 'success' : 'warning'}`}>
              {online ? <Wifi size={20} /> : <WifiOff size={20} />}
            </span>
            <div>
              <strong>{online ? 'Connexion disponible' : 'Mode hors ligne'}</strong>
              <span>
                {online
                  ? 'Les saisies sont synchronisées automatiquement.'
                  : 'Vos saisies restent sur cet appareil.'}
              </span>
            </div>
            <Badge tone={online ? 'success' : 'warning'}>{online ? 'En ligne' : 'Hors ligne'}</Badge>
          </div>
          <div className="sync-details">
            <div>
              <span>Éléments en attente</span>
              <strong>{pending}</strong>
            </div>
            <div>
              <span>Dernière synchronisation</span>
              <strong>{lastSync ? lastSync.toLocaleTimeString('fr-FR') : '—'}</strong>
            </div>
          </div>
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={syncing}
            disabled={!online}
            onClick={() => void syncNow()}
          >
            {syncing ? 'Synchronisation…' : 'Synchroniser maintenant'}
          </Button>
        </div>
      </section>

      <section className="settings-section">
        <SectionTitle eyebrow="Élevage" title="Modèle d’entretien" />
        <div className="setting-card">
          <Link to="/care-template" state={{ from: '/settings' }} className="setting-row">
            <span className="setting-icon success">
              <BookOpen size={20} />
            </span>
            <div>
              <strong>Programme des lots</strong>
              <span>Vaccins, soins et tâches repris par chaque nouveau lot</span>
            </div>
            <ChevronRight size={20} />
          </Link>
        </div>
      </section>

      <section className="settings-section">
        <SectionTitle eyebrow="Interface" title="Apparence" />
        <div className="setting-card appearance-card">
          <div className="theme-options">
            {(
              [
                ['clair', Sun, 'Clair'],
                ['sombre', Moon, 'Sombre'],
                ['systeme', SettingsIcon, 'Système']
              ] as Array<[ThemePreference, typeof Sun, string]>
            ).map(([id, Icon, label]) => (
              <button
                type="button"
                key={id}
                className={theme === id ? 'active' : ''}
                onClick={() => setTheme(id)}
              >
                <Icon size={20} />
                <span>{label}</span>
                {theme === id ? <Check size={15} /> : null}
              </button>
            ))}
          </div>
          <div className="setting-row border-top">
            <span className="setting-icon">
              <Eye size={20} />
            </span>
            <div>
              <strong>Contraste élevé</strong>
              <span>Renforce bordures et contrastes</span>
            </div>
            <Switch checked={highContrast} onChange={setHighContrast} label="Contraste élevé" />
          </div>
        </div>
      </section>

      <section className="settings-section">
        <SectionTitle eyebrow="Application" title="Installation PWA" />
        <div className="install-card">
          <div className="install-icon">
            <Sprout size={25} />
          </div>
          <div>
            <strong>Installer Ma Ferme Ma Passion</strong>
            <span>
              {isStandalone()
                ? 'Application installée sur cet appareil.'
                : isIOS
                  ? 'Dans Safari : bouton Partager, puis « Sur l’écran d’accueil ».'
                  : 'Accès rapide depuis votre écran d’accueil, même hors ligne.'}
            </span>
          </div>
          <Button
            variant="secondary"
            onClick={() => void handleInstall()}
            disabled={isStandalone()}
          >
            {isStandalone() ? 'Installée' : 'Installer'}
          </Button>
        </div>
      </section>

      <Button
        variant="danger"
        icon={LogOut}
        className="logout-btn"
        onClick={() => setLogoutSheet(true)}
      >
        Se déconnecter
      </Button>
      <p className="version">Version 1.0 · API /api/v1</p>

      <Sheet open={farmSheet} onClose={() => setFarmSheet(false)} title="Ajouter une ferme">
        <form className="form-stack sheet-form" onSubmit={handleCreateFarm}>
          <Field
            label="Nom de la ferme"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex. Ferme annexe"
            required
            minLength={2}
          />
          <Button type="submit" icon={Plus} loading={creating}>
            Créer la ferme
          </Button>
        </form>
      </Sheet>

      <Sheet open={logoutSheet} onClose={() => setLogoutSheet(false)} title="Se déconnecter ?">
        <div className="confirm-sheet">
          <div className="confirm-icon">
            <LogOut size={26} />
          </div>
          <p>Vos données synchronisées resteront accessibles à votre prochaine connexion.</p>
          <div>
            <Button variant="secondary" onClick={() => setLogoutSheet(false)}>
              Annuler
            </Button>
            <Button variant="danger" onClick={() => void logout()}>
              Se déconnecter
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
