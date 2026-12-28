import type { CareCategory } from './enums';

export interface CareProtocolStep {
  dayAge: number;
  title: string;
  category: CareCategory;
  notes?: string;
}

/**
 * Programme d'entretien Goliath proposé par défaut à chaque ferme.
 * Les âges sont exprimés en jours après l'arrivée du lot.
 * Ce modèle est copié dans la ferme puis reste entièrement modifiable.
 */
export const GOLIATH_CARE_PROTOCOL: CareProtocolStep[] = [
  {
    dayAge: 0,
    title: 'Préparation du poulailler',
    category: 'CARE',
    notes: 'Nettoyer, désinfecter et préchauffer le bâtiment avant l’arrivée.'
  },
  {
    dayAge: 0,
    title: 'Accueil des poussins',
    category: 'CARE',
    notes: 'Eau fraîche avec vitamines, vérifier la température et l’espacement.'
  },
  {
    dayAge: 1,
    title: 'Vitamines anti-stress',
    category: 'VITAMIN',
    notes: 'Dans l’eau de boisson pendant 2 à 3 jours.'
  },
  {
    dayAge: 4,
    title: 'Contrôle température et litière',
    category: 'CARE',
    notes: 'Litière sèche, température homogène, densité correcte.'
  },
  {
    dayAge: 7,
    title: 'Newcastle HB1',
    category: 'VACCINE',
    notes: 'Administration en eau de boisson ou goutte oculaire.'
  },
  {
    dayAge: 10,
    title: 'Vitamines post-vaccinales',
    category: 'VITAMIN',
    notes: 'Soutenir la réponse immunitaire après la vaccination.'
  },
  {
    dayAge: 14,
    title: 'Gumboro (1re dose)',
    category: 'VACCINE',
    notes: 'Prévoir 2 h sans eau avant l’administration.'
  },
  {
    dayAge: 18,
    title: 'Vitamines et électrolytes',
    category: 'VITAMIN',
    notes: 'Pendant les fortes chaleurs ou après un stress.'
  },
  {
    dayAge: 21,
    title: 'Newcastle Lasota',
    category: 'VACCINE',
    notes: 'Rappel en eau de boisson.'
  },
  {
    dayAge: 24,
    title: 'Changement d’aliment croissance',
    category: 'CARE',
    notes: 'Passer progressivement du démarrage à la croissance.'
  },
  {
    dayAge: 28,
    title: 'Gumboro (rappel)',
    category: 'VACCINE',
    notes: 'Vérifier la propreté des abreuvoirs avant la distribution.'
  },
  {
    dayAge: 32,
    title: 'Pesée et contrôle de croissance',
    category: 'CARE',
    notes: 'Peser un échantillon représentatif et comparer à la courbe Goliath.'
  },
  {
    dayAge: 35,
    title: 'Rappel Newcastle',
    category: 'VACCINE',
    notes: 'Dernier rappel avant la finition.'
  },
  {
    dayAge: 38,
    title: 'Changement d’aliment finition',
    category: 'CARE',
    notes: 'Transition progressive vers l’aliment de finition.'
  },
  {
    dayAge: 42,
    title: 'Bilan sanitaire et pesée finale',
    category: 'CARE',
    notes: 'Contrôler l’état général, le poids moyen et la mortalité cumulée.'
  }
];
