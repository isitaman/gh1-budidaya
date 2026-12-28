import sprite from '../assets/sprite.svg?raw';

/** Sprite brand statis dari starter (bukan data pengguna). */
export default function Sprite() {
  return <span className="hidden" aria-hidden="true" dangerouslySetInnerHTML={{ __html: sprite }} />;
}
