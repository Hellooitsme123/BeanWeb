// Main menu background + title, exported from the Shaders editor ("hello world", id 4754519).
// Needs WebGPU. If it can't start, the canvas stays transparent and the old
// #background image + #gametitle banner are shown instead.
import { createShader } from 'https://cdn.jsdelivr.net/npm/shaders@5/dist/js/bundle.js';

const TITLE_ID = 'idmx8tqbjt0fs122wcy';

const canvas = document.getElementById('menu-shader');
const menu = document.getElementById('menu');
const gametitle = document.getElementById('gametitle');
// The Dither layers that draw 'nightmarishly' and 'quest for bean': shown on the main menu only.
const TITLE_LAYERS = ['idmx8xbvbvtljviybxo', 'idmx8tzhyjww1hofk02'];

const components = [
  {
    type: 'DropShadow',
    id: 'idmx8xgfnbzs32gdmu8',
    props: { blur: 7.5, color: '#fff0f0', distance: 0.16 },
    children: [
      {
        type: 'Dither',
        id: 'idmx8xbvbvtljviybxo',
        props: {
          colorA: '#541d8adb',
          colorB: '#be99f0',
          maskSource: 'idmx8wwlcni7tnvkprh',
          pixelSize: 5,
          threshold: 0.66,
          visible: true,
        },
        children: [
          {
            type: 'Text',
            id: 'idmx8wwlcni7tnvkprh',
            props: {
              center: { x: 0.5, y: 0.27 },
              color: '#e4d1ff',
              fontFamily: 'Alex Brush',
              fontSize: 0.18,
              letterSpacing: -0.045,
              text: 'nightmarishly',
              visible: true,
            },
          },
        ],
      },
    ],
  },
  {
    type: 'DropShadow',
    id: 'idmx8xfegad6jn59mnv',
    props: { blur: 7.5, color: '#fff0f0', distance: 0.03 },
    children: [
      {
        type: 'Dither',
        id: 'idmx8tzhyjww1hofk02',
        props: {
          colorA: '#541d8adb',
          maskSource: 'idmx8x35nvp4rc3qwx0',
          pixelSize: 5,
          threshold: 0.66,
          visible: true,
        },
        children: [
          {
            type: 'Group',
            id: 'idmx8x35nvp4rc3qwx0',
            children: [
              {
                type: 'Text',
                id: TITLE_ID,
                props: {
                  center: { x: 0.5, y: 0.14 },
                  fontFamily: 'Alex Brush',
                  fontSize: 0.32,
                  letterSpacing: -0.045,
                  text: 'quest for bean',
                  visible: true,
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    type: 'MeshGradient',
    id: 'idmx8tqbjtu3huzd5g2',
    props: {
      count: 6,
      drift: 1,
      opacity: 0.25,
      seed: 36,
      smoothness: 4.83,
      speed: 10,
      stops: [
        { color: '#0f121f', position: 0.1517 },
        { color: '#00008f', position: 0.5488 },
        { color: '#8800ff', position: 1 },
      ],
      swirl: 0.31,
      variation: 0.42,
    },
  },
  {
    type: 'Plasma',
    id: 'idmx8tud43t0wm3rv1j',
    props: {
      blendMode: 'linearDodge',
      contrast: 1.4,
      density: 3.7,
      intensity: 1.8,
      speed: 2.8,
      stops: [
        { color: '#7018be', position: 0 },
        { color: '#000000', position: 1 },
      ],
      visible: true,
      warp: 1,
    },
  },
  {
    type: 'CursorRipples',
    id: 'idmx8tqbjt4i4ixac4c',
    props: {
      boundingBox: {
        width: { unit: 'uv', value: 1.1624 },
        height: { unit: 'uv', value: 1.1842 },
      },
      decay: 11.9,
      intensity: 7.1,
      visible: true,
    },
  },
];

async function start() {
  if (!canvas || !navigator.gpu) return; // no WebGPU: keep the image fallback

  let shader;
  try {
    shader = await createShader(canvas, { components }, { toneMapping: 'aces' });
  } catch (err) {
    console.warn('Menu shader failed to start, using fallback background.', err);
    return;
  }

  // The shader draws the title now, so hide the old HTML banner.
  // Wait a couple of frames so the first image is on the canvas, then fade it in.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      menu.classList.add('shader-active');
      document.body.classList.add('menu-shader-running');
    })
  );

  // The plasma stays up behind the mode and character screens (style.css), but the titles belong to the menu.
  const syncTitleLayers = () => {
    const onMenu = document.body.dataset.screen === 'menu';
    TITLE_LAYERS.forEach((id) => shader.update(id, { visible: onMenu }));
  };
  new MutationObserver(syncTitleLayers).observe(document.body, { attributeFilter: ['data-screen'] });
  syncTitleLayers();

  // script.js rewrites #gametitle ("You Lose..", "Victory!", ...).
  // Mirror those changes into the shader's title text.
  const DEFAULT_TITLE = 'QUEST FOR BEAN';
  const syncTitle = () => {
    const t = gametitle.textContent.trim();
    shader.update(TITLE_ID, {
      text: t.toUpperCase() === DEFAULT_TITLE ? 'quest for bean' : t,
    });
  };
  new MutationObserver(syncTitle).observe(gametitle, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  syncTitle();
}

start();
