import { useTranslation } from 'react-i18next'

/** Platzhalter, bis in Meilenstein 2 der echte 3D-Globus (React Three Fiber) kommt. */
export function GlobePlaceholder() {
  const { t } = useTranslation()
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div
        className="flex size-[min(70vh,70vw)] items-center justify-center rounded-full text-center text-sm text-sky-100/70"
        style={{
          background: 'radial-gradient(circle at 35% 30%, #3b82c4, #1e3a5f 55%, #0b1626 100%)',
          boxShadow: '0 0 80px rgb(56 189 248 / 0.25), inset -30px -30px 80px rgb(0 0 0 / 0.5)',
        }}
      >
        <span className="max-w-48">{t('globe.placeholder')}</span>
      </div>
    </div>
  )
}
