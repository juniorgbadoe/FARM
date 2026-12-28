import { describe, expect, it } from 'vitest';
import { createCareTemplateTaskSchema, updateCareTemplateTaskSchema } from './careTemplate';

describe('createCareTemplateTaskSchema', () => {
  it('accepte une étape complète', () => {
    const result = createCareTemplateTaskSchema.safeParse({
      dayAge: 7,
      title: 'Newcastle HB1',
      category: 'VACCINE',
      notes: 'Eau de boisson'
    });
    expect(result.success).toBe(true);
  });

  it('applique la catégorie Entretien par défaut', () => {
    const result = createCareTemplateTaskSchema.parse({
      dayAge: 3,
      title: 'Nettoyage des abreuvoirs'
    });
    expect(result.category).toBe('CARE');
  });

  it('refuse un âge négatif ou un titre vide', () => {
    expect(
      createCareTemplateTaskSchema.safeParse({ dayAge: -1, title: 'Test' }).success
    ).toBe(false);
    expect(
      createCareTemplateTaskSchema.safeParse({ dayAge: 2, title: ' ' }).success
    ).toBe(false);
  });
});

describe('updateCareTemplateTaskSchema', () => {
  it('accepte une mise à jour partielle', () => {
    expect(updateCareTemplateTaskSchema.safeParse({ title: 'Nouveau titre' }).success).toBe(true);
  });

  it('refuse une catégorie inconnue', () => {
    expect(
      updateCareTemplateTaskSchema.safeParse({ category: 'INCONNU' }).success
    ).toBe(false);
  });
});
