import type { HeaderLogo } from '@/lib/logo'
import styles from './LogoImage.module.css'

/**
 * Header logo 0.1.1 as uploaded in «Настройки сайта и интеграции» → «Логотип» (Ewan, 2026-12-10), in the header and
 * the site menu. Both sit on the slate bar in either theme (the editorial studio design, Ewan, 2026-12-10), so this is
 * always the light version made for dark backgrounds, or the main file when there is none. The link around it carries
 * the name (`aria-label`), so the image itself is silent.
 */
export function LogoImage({ logo }: { logo: HeaderLogo }) {
  return <img className={styles.img} src={logo.dark.src} width={logo.dark.width} height={logo.dark.height} alt="" />
}
