import type { HeaderLogo } from '@/lib/logo'
import styles from './LogoImage.module.css'

/**
 * Header logo 0.1.1 as uploaded in «Настройки сайта и интеграции» → «Логотип» (Ewan, 2026-12-10), in the header and
 * the site menu. With a file for each theme, CSS shows the one for the theme in force, before any script runs, so the
 * page never flashes the other. The link around it carries the name (`aria-label`), so the image itself is silent.
 */
export function LogoImage({ logo }: { logo: HeaderLogo }) {
  if (logo.light.src === logo.dark.src) return <img className={styles.img} src={logo.light.src} width={logo.light.width} height={logo.light.height} alt="" />
  return (
    <>
      <img className={styles.img} data-for="light" src={logo.light.src} width={logo.light.width} height={logo.light.height} alt="" />
      <img className={styles.img} data-for="dark" src={logo.dark.src} width={logo.dark.width} height={logo.dark.height} alt="" />
    </>
  )
}
