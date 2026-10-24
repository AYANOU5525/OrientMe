import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formaterRapport } from './rapport';
import { agreger } from './stats';

test('le rapport du terminal affiche les chiffres clés et les noms des filières', () => {
  const rapport = formaterRapport(
    agreger([
      { type: 'orientation', date: '2026-10-20T10:00:00Z', serieBAC: 'BAC D', domaines: ['Santé'], filieres: ['sante', 'biologie-medicale', 'agronomie'] },
      { type: 'choix', date: '2026-10-20T10:05:00Z', filiereId: 'sante' },
      { type: 'avis', date: '2026-10-20T10:06:00Z', utile: true },
    ])
  );

  assert.match(rapport, /Orientations réalisées\s+1/);
  assert.match(rapport, /Plans de rentrée demandés\s+1 \(100 %/);
  assert.match(rapport, /Élèves aidés \(avis positifs\) 100 % sur 1 avis/);
  assert.match(rapport, /Sciences de la Santé/);
  assert.match(rapport, /BAC D/);
});

test('le rapport reste lisible sans aucune donnée', () => {
  const rapport = formaterRapport(agreger([]));
  assert.match(rapport, /Orientations réalisées\s+0/);
  assert.match(rapport, /pas encore de données/);
});
