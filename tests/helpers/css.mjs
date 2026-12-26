/** Lecture des feuilles de style par les tests : règles, conditions @media et propriétés, sans rendu. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** Contenu d'un fichier du projet, chemin depuis la racine. */
export const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
/** Condition unique des règles téléphone (AD-9). */
export const PHONE = '@media (max-width: 760px)';

/** Règles d'une feuille : { media, selector, body }, media vide hors @media. Commentaires retirés. */
export function rules(css) {
  const out = [];
  const walk = (text, media) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      let depth = 1;
      let close = open + 1;
      for (; depth > 0; close++) depth += text[close] === '{' ? 1 : text[close] === '}' ? -1 : 0;
      const prelude = text.slice(i, open).trim();
      const body = text.slice(open + 1, close - 1);
      if (prelude.startsWith('@media')) walk(body, prelude);
      else out.push({ media, selector: prelude, body });
      i = close;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''), '');
  return out;
}

/** Corps de la règle `selector` sous `media` ; échoue si elle n'existe pas. */
export function rule(path, media, selector) {
  const found = rules(read(path)).find((r) => r.media === media && r.selector === selector);
  assert.ok(found, `${path} : ${media || 'hors @media'} ${selector}`);
  return found.body;
}

/** Valeur de la propriété `name` dans le corps d'une règle (undefined si absente). */
export function value(body, name) {
  return body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].trim();
}
