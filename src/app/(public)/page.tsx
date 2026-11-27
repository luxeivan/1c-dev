import { APP_NAME, APP_TAGLINE } from '@/lib/constants';

export default function HomePage() {
  return (
    <section className="hero">
      <p className="hero__eyebrow">Внутренний каталог</p>
      <h1 className="hero__title">Hello, {APP_NAME}</h1>
      <p className="hero__lead">{APP_TAGLINE}</p>
      <p className="hero__note">
        Этап 1: скелет проекта и инфраструктура. Дальше — разработки, ревизии, версии, публичная
        часть.
      </p>
    </section>
  );
}
