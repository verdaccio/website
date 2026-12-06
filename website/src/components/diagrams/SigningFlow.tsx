import {
  Caption,
  DESKTOP_ONE,
  Frame,
  Layout,
  MOBILE_ONE,
  Pill,
  Pkt,
  Root,
  box,
  lerp,
  rails,
  styles,
} from './shared';
import type { Variant } from './shared';

import clsx from 'clsx';
import React from 'react';

const ARIA =
  'Animation: a publish reaches Verdaccio, which hashes the tarball it received, signs the name, version and integrity with the registry key, and stores the version with its signature.';

const TEXT = {
  desktop: {
    client: ['Developer', 'pnpm publish'],
    target: { name: 'Storage', url: 'my-lib/package.json', pill: 'dist.signatures', pillW: 170 },
    caps: [
      ['1 · pnpm publish reaches Verdaccio'],
      ['2 · Verdaccio hashes the tarball it received and signs name@version:integrity'],
      ['3 · The version is stored with its signature, ready for audit signatures'],
    ],
  },
  mobile: {
    client: ['Developer', 'pnpm publish'],
    target: { name: 'Storage', url: 'package.json', pill: 'SIGNED', pillW: 110 },
    caps: [
      ['1 · pnpm publish reaches', 'Verdaccio'],
      ['2 · The tarball is hashed', 'and the version signed'],
      ['3 · The version is stored', 'with its signature'],
    ],
  },
};

const Diagram = ({ variant, l }: { variant: Variant; l: Layout }): React.ReactElement => {
  const t = TEXT[variant];
  const mobile = variant === 'mobile';
  const core = l.core;
  const target = l.targets[0];
  const start = lerp(l.coreOut, l.targetIn[0], 0.12);
  const end = lerp(l.coreOut, l.targetIn[0], 0.88);
  const tpl = {
    x: core.x + 24,
    y: core.y + (mobile ? 58 : 66),
    w: core.w - 48,
    h: mobile ? 66 : 96,
  };

  return (
    <Frame variant={variant} viewBox={l.viewBox} label={ARIA}>
      {rails(l)}

      <rect {...box(l.client)} rx="14" className={styles.node} />
      <text x={l.client.x + 18} y={l.client.y + (mobile ? 28 : 38)} className={styles.title}>
        {t.client[0]}
      </text>
      <text x={l.client.x + 18} y={l.client.y + (mobile ? 48 : 62)} className={styles.mono}>
        {t.client[1]}
      </text>

      <rect {...box(core)} rx="18" className={styles.core} />
      <text x={core.x + 24} y={core.y + 38} className={styles.coreTitle}>
        verdaccio
      </text>
      <text x={core.x + core.w - 24} y={core.y + 38} textAnchor="end" className={styles.coreMono}>
        signing key
      </text>
      <rect {...box(tpl)} rx="10" className={styles.tpl} />
      <g className={styles.showD}>
        <text x={tpl.x + 16} y={tpl.y + 26} className={styles.tplLabel}>
          TARBALL HASH
        </text>
        <text x={tpl.x + 16} y={tpl.y + (mobile ? 50 : 62)} className={styles.tplText}>
          sha512-1nEqB1…
        </text>
      </g>
      <g className={styles.showE}>
        <text x={tpl.x + 16} y={tpl.y + 26} className={styles.tplLabel}>
          SIGNED
        </text>
        <text x={tpl.x + 16} y={tpl.y + (mobile ? 50 : 62)} className={styles.tplText}>
          keyid + sig
        </text>
      </g>

      <rect {...box(target)} rx="14" className={styles.node} />
      <text x={target.x + (mobile ? 12 : 22)} y={target.y + 28} className={styles.title}>
        {t.target.name}
      </text>
      <text
        x={target.x + (mobile ? 12 : 22)}
        y={target.y + 48}
        className={clsx(styles.mono, mobile && styles.monoSm)}
      >
        {t.target.url}
      </text>
      <Pill
        x={target.x + (mobile ? 10 : 22)}
        y={target.y + 64}
        w={t.target.pillW}
        text={t.target.pill}
        ok
        show="showF"
      />

      <Pkt slot="pktPublish" from={l.clientExit} to={l.coreEntry} label="PUT my-lib" />
      <Pkt slot="pktPost" from={start} to={end} label="+ signature" data />

      <Caption
        cls="capA"
        lines={t.caps[0]}
        x={l.captionPos[0]}
        y={l.captionPos[1]}
        lh={l.captionLh}
      />
      <Caption
        cls="capB"
        lines={t.caps[1]}
        x={l.captionPos[0]}
        y={l.captionPos[1]}
        lh={l.captionLh}
      />
      <Caption
        cls="capC"
        lines={t.caps[2]}
        x={l.captionPos[0]}
        y={l.captionPos[1]}
        lh={l.captionLh}
      />
    </Frame>
  );
};

const SigningFlow = (): React.ReactElement => (
  <Root>
    <Diagram variant="desktop" l={DESKTOP_ONE} />
    <Diagram variant="mobile" l={MOBILE_ONE} />
  </Root>
);

export default SigningFlow;
