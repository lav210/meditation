export interface Track {
  id: string;
  title: string;
  file: string;
  /** Путь к картинке-фону (из public/). Если задан coverSlice — показывается один из вертикальных «срезов» картинки (0 = верх, 5 = низ). */
  cover?: string;
  /** Номер среза для общей картинки с несколькими фонами (0..5). Картинка делится по вертикали на 6 частей. */
  coverSlice?: number;
  /** Сдвиг позиции среза в % (отрицательный — поднять кадр вверх). */
  coverSliceAdjust?: number;
  /** Length as m:ss, shown on the card. Update when the audio file changes. */
  duration?: string;
  /** Color of the progress line while this track is open, picked from the practice's theme. */
  accent?: string;
}

/** Градиенты для карточек без обложки (по индексу 0..n) */
export const trackGradients = [
  'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
  'linear-gradient(135deg, #1a1a24 0%, #2d2d44 50%, #1e2a3a 100%)',
  'linear-gradient(135deg, #0f1a1f 0%, #1a2f2a 50%, #0d2818 100%)',
  'linear-gradient(135deg, #1a1e2e 0%, #252b42 50%, #1a2342 100%)',
  'linear-gradient(135deg, #1f1a14 0%, #2a2618 50%, #2d2818 100%)',
  'linear-gradient(135deg, #141a1a 0%, #1e2a28 50%, #1a2828 100%)',
  'linear-gradient(135deg, #1f1614 0%, #2a1e1a 50%, #2d2218 100%)',
  'linear-gradient(135deg, #1f1a0f 0%, #2a2614 50%, #2d2a18 100%)',
];

/** Одна картинка с 6 фонами стихий сверху вниз: вода, воздух, дерево, земля, огонь, солнце */
const ELEMENTS_COVER = 'audio/covers/elements.webp'

export const tracks: Track[] = [
  { id: '1', title: 'Размещение внимания', file: 'audio/track-01.mp3', duration: '20:49', accent: '#8f86e0', cover: 'audio/covers/track-01.webp' },
  { id: '2', title: 'Дыхание кожей', file: 'audio/track-02.mp3', duration: '13:48', accent: '#5fb8ad', cover: 'audio/covers/track-02.webp' },
  { id: '3', title: 'Стихия воды', file: 'audio/track-03.mp3', duration: '24:56', accent: '#4fa8c4', cover: ELEMENTS_COVER, coverSlice: 0 },
  { id: '4', title: 'Стихия воздуха', file: 'audio/track-04.mp3', duration: '21:22', accent: '#a9b9cc', cover: ELEMENTS_COVER, coverSlice: 1 },
  { id: '5', title: 'Стихия дерева', file: 'audio/track-05.mp3', duration: '20:34', accent: '#7fae6a', cover: ELEMENTS_COVER, coverSlice: 2 },
  { id: '6', title: 'Стихия земли', file: 'audio/track-06.mp3', duration: '22:15', accent: '#b89466', cover: ELEMENTS_COVER, coverSlice: 3 },
  { id: '7', title: 'Стихия огня', file: 'audio/track-07.mp3', duration: '22:49', accent: '#e8843c', cover: ELEMENTS_COVER, coverSlice: 4 },
  { id: '8', title: 'Стихия солнца', file: 'audio/track-08.mp3', duration: '17:37', accent: '#e6c15a', cover: ELEMENTS_COVER, coverSlice: 5, coverSliceAdjust: -2 },
];
