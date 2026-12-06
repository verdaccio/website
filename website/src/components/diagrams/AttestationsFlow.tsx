import {
  Caption,
  DESKTOP_ONE,
  Frame,
  Layout,
  MOBILE_ONE,
  Pill,
  Pkt,
  Pt,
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
  'Animation: a CI workflow publishes a package to npmjs with provenance. Later a client asks Verdaccio for the attestation of that proxied package; Verdaccio asks the uplink, relays the bundle as it is, and the client verifies it.';

type Rect = { x: number; y: number; w: number; h: number };

// the uplink keeps its place; the CI that published the package sits next to it
const GEOMETRY: Record<Variant, { l: Layout; ci: Rect; ciOut: Pt; uplinkIn: Pt }> = {
  desktop: {
    l: {
      ...DESKTOP_ONE,
      client: { x: 10, y: 165, w: 170, h: 90 },
      targets: [{ x: 720, y: 190, w: 260, h: 100 }],
      targetIn: [[720, 240]],
    },
    ci: { x: 720, y: 20, w: 260, h: 90 },
    ciOut: [850, 110],
    uplinkIn: [850, 190],
  },
  mobile: {
    l: {
      ...MOBILE_ONE,
      viewBox: '0 0 360 670',
      targets: [{ x: 110, y: 380, w: 140, h: 90 }],
      targetIn: [[180, 380]],
      captionPos: [180, 630],
    },
    ci: { x: 110, y: 525, w: 140, h: 65 },
    ciOut: [180, 525],
    uplinkIn: [180, 470],
  },
};

const TEXT = {
  desktop: {
    client: ['Your team', 'audit signatures'],
    ci: ['GitHub Actions', 'npm publish --provenance'],
    uplink: { name: 'npmjs', url: 'registry.npmjs.org', pill: 'HAS ATTESTATION', pillW: 170 },
    verified: { text: 'VERIFIED', w: 170 },
    caps: [
      ['1 · A CI workflow publishes the package to npmjs with provenance'],
      ['2 · A client asks Verdaccio, not npmjs, for the attestation'],
      ['3 · Verdaccio relays the bundle of the uplink as it is'],
      ['4 · The client verifies the bundle; Verdaccio does not'],
    ],
  },
  mobile: {
    client: ['Client', 'audit signatures'],
    ci: ['CI', '--provenance'],
    uplink: { name: 'npmjs', url: 'npmjs.org', pill: 'ATTESTED', pillW: 110 },
    verified: { text: 'VERIFIED', w: 90 },
    caps: [
      ['1 · A CI workflow publishes', 'to npmjs with provenance'],
      ['2 · A client asks Verdaccio', 'for the attestation'],
      ['3 · Verdaccio relays the', 'bundle of the uplink'],
      ['4 · The client verifies it;', 'Verdaccio does not'],
    ],
  },
};

const CAPTIONS = ['capP1', 'capP2', 'capP3', 'capP4'] as const;

const Diagram = ({ variant }: { variant: Variant }): React.ReactElement => {
  const t = TEXT[variant];
  const { l, ci, ciOut, uplinkIn } = GEOMETRY[variant];
  const mobile = variant === 'mobile';
  const core = l.core;
  const uplink = l.targets[0];
  const start = lerp(l.coreOut, l.targetIn[0], 0.12);
  const end = lerp(l.coreOut, l.targetIn[0], 0.88);
  const verified = mobile
    ? { x: l.client.x + l.client.w + 6, y: l.client.y + 18 }
    : { x: l.client.x, y: l.client.y + l.client.h + 10 };

  return (
    <Frame variant={variant} viewBox={l.viewBox} label={ARIA}>
      {rails(l)}
      <line x1={ciOut[0]} y1={ciOut[1]} x2={uplinkIn[0]} y2={uplinkIn[1]} className={styles.rail} />

      <rect {...box(l.client)} rx="14" className={styles.node} />
      <text x={l.client.x + 18} y={l.client.y + (mobile ? 28 : 38)} className={styles.title}>
        {t.client[0]}
      </text>
      <text
        x={l.client.x + 18}
        y={l.client.y + (mobile ? 48 : 62)}
        className={clsx(styles.mono, mobile && styles.monoSm)}
      >
        {t.client[1]}
      </text>
      <Pill x={verified.x} y={verified.y} w={t.verified.w} text={t.verified.text} ok show="showG" />

      <rect {...box(core)} rx="18" className={styles.core} />
      <text x={core.x + 24} y={core.y + 38} className={styles.coreTitle}>
        verdaccio
      </text>
      <text x={core.x + core.w - 24} y={core.y + 38} textAnchor="end" className={styles.coreMono}>
        :4873
      </text>
      <Pill
        x={core.x + core.w / 2 - 80}
        y={core.y + core.h - 52}
        w={160}
        text="RELAYED AS IS"
        onCore
        show="showP2"
      />
      {!mobile && (
        <g>
          <rect
            x={core.x + 24}
            y={core.y + 62}
            width={core.w - 48}
            height="100"
            rx="10"
            className={styles.tpl}
          />
          <text x={core.x + 40} y={core.y + 86} className={styles.tplLabel}>
            FLAGS
          </text>
          <text x={core.x + 40} y={core.y + 122} className={styles.tplText}>
            signatures: true
          </text>
        </g>
      )}

      <rect {...box(ci)} rx="14" className={styles.node} />
      <text x={ci.x + (mobile ? 12 : 22)} y={ci.y + (mobile ? 26 : 36)} className={styles.title}>
        {t.ci[0]}
      </text>
      <text
        x={ci.x + (mobile ? 12 : 22)}
        y={ci.y + (mobile ? 46 : 60)}
        className={clsx(styles.mono, mobile && styles.monoSm)}
      >
        {t.ci[1]}
      </text>

      <rect {...box(uplink)} rx="14" className={styles.node} />
      <text x={uplink.x + (mobile ? 12 : 22)} y={uplink.y + 28} className={styles.title}>
        {t.uplink.name}
      </text>
      <text
        x={uplink.x + (mobile ? 12 : 22)}
        y={uplink.y + 48}
        className={clsx(styles.mono, mobile && styles.monoSm)}
      >
        {t.uplink.url}
      </text>
      <Pill
        x={uplink.x + (mobile ? 10 : 22)}
        y={uplink.y + (mobile ? 58 : 64)}
        w={t.uplink.pillW}
        text={t.uplink.pill}
        ok
        show="showP1"
      />

      <Pkt slot="pktP1" from={ciOut} to={uplinkIn} label="provenance" data />
      <Pkt slot="pktP2" from={l.clientExit} to={l.coreEntry} label="GET bundle" />
      <Pkt slot="pktP3" from={start} to={end} label="GET bundle" />
      <Pkt slot="pktP4" from={end} to={start} label=".sigstore" data />
      <Pkt slot="pktP5" from={l.coreEntry} to={l.clientExit} label=".sigstore" data />

      {CAPTIONS.map((cls, i) => (
        <Caption
          key={cls}
          cls={cls}
          lines={t.caps[i]}
          x={l.captionPos[0]}
          y={l.captionPos[1]}
          lh={l.captionLh}
        />
      ))}
    </Frame>
  );
};

const AttestationsFlow = (): React.ReactElement => (
  <Root>
    <Diagram variant="desktop" />
    <Diagram variant="mobile" />
  </Root>
);

export default AttestationsFlow;
