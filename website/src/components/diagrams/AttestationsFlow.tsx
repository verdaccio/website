import {
  Caption,
  DESKTOP,
  Frame,
  Layout,
  MOBILE,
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
  'Animation: a client asks Verdaccio for the provenance attestation of a proxied package. Verdaccio asks the uplink that served the version, relays the bundle as it is, and the client verifies it.';

// one uplink: the attestation is asked to the uplink that served the version
const DESKTOP_ONE: Layout = {
  ...DESKTOP,
  client: { x: 10, y: 165, w: 170, h: 90 },
  targets: [{ x: 720, y: 160, w: 260, h: 100 }],
  targetIn: [[720, 210]],
};

const MOBILE_ONE: Layout = {
  ...MOBILE,
  targets: [{ x: 110, y: 400, w: 140, h: 100 }],
  targetIn: [[180, 400]],
};

const TEXT = {
  desktop: {
    client: ['Your team', 'audit signatures'],
    target: { name: 'npmjs', url: 'registry.npmjs.org', pill: '200 · BUNDLE', pillW: 170 },
    verified: { text: 'VERIFIED', w: 150 },
    caps: [
      ['1 · The client asks Verdaccio, not npmjs, for the attestation'],
      ['2 · Verdaccio relays the bundle of the uplink that served the version'],
      ['3 · The client verifies the bundle; Verdaccio does not'],
    ],
  },
  mobile: {
    client: ['Client', 'audit signatures'],
    target: { name: 'npmjs', url: 'npmjs.org', pill: 'BUNDLE', pillW: 110 },
    verified: { text: 'VERIFIED', w: 90 },
    caps: [
      ['1 · The client asks Verdaccio,', 'not npmjs, for the attestation'],
      ['2 · Verdaccio relays the bundle', 'of the uplink'],
      ['3 · The client verifies it;', 'Verdaccio does not'],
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
  const verified = mobile
    ? { x: l.client.x + l.client.w + 6, y: l.client.y + 18 }
    : { x: l.client.x, y: l.client.y + l.client.h + 10 };

  return (
    <Frame variant={variant} viewBox={l.viewBox} label={ARIA}>
      {rails(l)}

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
        show="showC"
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
        show="showB"
      />

      <Pkt slot="pktIn" from={l.clientExit} to={l.coreEntry} label="GET bundle" />
      <Pkt slot="pktFan" from={start} to={end} label="GET bundle" />
      <Pkt slot="pktBack" from={end} to={start} label=".sigstore" data />
      <Pkt slot="pktOut" from={l.coreEntry} to={l.clientExit} label=".sigstore" data />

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

const AttestationsFlow = (): React.ReactElement => (
  <Root>
    <Diagram variant="desktop" l={DESKTOP_ONE} />
    <Diagram variant="mobile" l={MOBILE_ONE} />
  </Root>
);

export default AttestationsFlow;
