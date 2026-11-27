import React from 'react'
import styles from './Header.module.css'

export default function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={`${styles.icon} anim-float`} aria-hidden="true">🎃</div>
        <div className={styles.titles}>
          <h1 className={styles.title}>Virtual Try-On</h1>
          <p className={styles.subtitle}>Summon your Halloween alter-ego</p>
        </div>
        <div className={`${styles.icon} anim-float`} style={{ animationDelay: '0.5s' }} aria-hidden="true">🦇</div>
      </div>
      <div className={styles.divider} aria-hidden="true" />
    </header>
  )
}
