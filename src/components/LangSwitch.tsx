import { getLang, setLang } from '../lib/i18n'

// HU | EN kapcsoló a fejlécben
export default function LangSwitch() {
  const l = getLang()
  return (
    <span className="lang-switch" data-no-translate role="group" aria-label="Nyelv / Language">
      <button className={l === 'hu' ? 'on' : ''} aria-pressed={l === 'hu'} onClick={() => l !== 'hu' && setLang('hu')}>HU</button>
      <button className={l === 'en' ? 'on' : ''} aria-pressed={l === 'en'} onClick={() => l !== 'en' && setLang('en')}>EN</button>
    </span>
  )
}
