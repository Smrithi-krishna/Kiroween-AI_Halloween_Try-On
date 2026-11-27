
import React from 'react'
import styles from './CostumeSelector.module.css'

export const COSTUMES = [
  {
    id: 'annabelle',
    name: 'Annabelle Inspired',
    image: '/costumes/annabelle.jpg',
    description: 'Haunted doll • Pale makeup • Red dress',
    tags: ['DOLL', 'HORROR'],
    accent: '#8b1a1a',
    makeup: 'Pale porcelain skin, rosy cheeks, dark eyes',
    hairstyle: 'Long auburn braided hair',
    outfit: 'Vintage white dress with red details',
    accessories: 'Red ribbons and antique doll styling',
  },
  {
    id: 'nun',
    name: 'The Demon Nun',
    image: '/costumes/demon-nun.jpg',
    description: 'Dark habit • Ghostly face • Eerie eyes',
    tags: ['SUPERNATURAL', 'DARK'],
    accent: '#4a1a6b',
    makeup: 'Ashen skin, dark eye sockets',
    hairstyle: 'Hair concealed beneath a habit',
    outfit: 'Black and white nun habit',
    accessories: 'Dark veil and gothic details',
  },
  {
    id: 'horror_nurse',
    name: 'Haunted Nurse',
    image: '/costumes/haunted-nurse.jpg',
    description: 'Distressed uniform • Bandages • Horror makeup',
    tags: ['PSYCHOLOGICAL', 'HORROR'],
    accent: '#5a2424',
    makeup: 'Pale skin, dark shadows and distressed effects',
    hairstyle: 'Messy hair or concealed hair',
    outfit: 'Vintage distressed nurse uniform',
    accessories: 'Medical bandages and accessories',
  },
  {
    id: 'samara',
    name: 'Cursed Ghost Girl',
    image: '/costumes/cursed-ghost.jpg',
    description: 'Long dark hair • White dress • Ghostly look',
    tags: ['GHOST', 'SUPERNATURAL'],
    accent: '#3a5a7a',
    makeup: 'Pale complexion and shadowed eyes',
    hairstyle: 'Long black hair covering part of the face',
    outfit: 'Aged white dress',
    accessories: 'Subtle ghostly effects',
  },
  {
    id: 'pennywise',
    name: 'Creepy Clown',
    image: '/costumes/creepy-clown.jpg',
    description: 'Clown makeup • Ruffled costume • Red accents',
    tags: ['CLOWN', 'HORROR'],
    accent: '#8b2525',
    makeup: 'White base, dramatic eyes and red detailing',
    hairstyle: 'Distinctive clown hairstyle',
    outfit: 'Vintage theatrical clown costume',
    accessories: 'Red balloon-inspired styling',
  },
  {
    id: 'm3gan',
    name: 'Possessed Doll',
    image: '/costumes/possessed-doll.jpg',
    description: 'Porcelain makeup • Doll dress • Eerie expression',
    tags: ['DOLL', 'THRILLER'],
    accent: '#7a6650',
    makeup: 'Flawless doll-like skin and defined eyes',
    hairstyle: 'Straight styled hair',
    outfit: 'Vintage cream dress with a bow',
    accessories: 'Hair bow and doll-inspired details',
  },
  {
    id: 'vampire',
    name: 'Gothic Vampire',
    image: '/costumes/gothic-vampire.jpg',
    description: 'Dark lips • Dramatic cape • Pale skin',
    tags: ['VAMPIRE', 'GOTHIC'],
    accent: '#8b1a1a',
    makeup: 'Pale skin, dark red lips and smoky eyes',
    hairstyle: 'Elegant dark hairstyle',
    outfit: 'Black and burgundy gothic clothing',
    accessories: 'Choker and vampire-inspired details',
  },
  {
    id: 'haunted_bride',
    name: 'Haunted Bride',
    image: '/costumes/haunted-bride.jpg',
    description: 'Torn bridal gown • Veil • Ghostly makeup',
    tags: ['GOTHIC', 'GHOST'],
    accent: '#aaa0a0',
    makeup: 'Pale skin and dark smoky eyes',
    hairstyle: 'Messy bridal hairstyle',
    outfit: 'Distressed vintage wedding gown',
    accessories: 'Tattered veil and antique jewellery',
  },
]

export default function CostumeSelector({ selectedId, onSelect }) {
  return (
    <section className={styles.container} aria-label="Costume selection">
      <h2 className={styles.sectionTitle}>
        <span className={styles.icon} aria-hidden="true">🎃</span>
        Enter the Horror Universe
      </h2>

      <div className={styles.grid} role="listbox" aria-label="Horror looks">
        {COSTUMES.map((costume) => {
          const isSelected = selectedId === costume.id

          return (
            <button
              key={costume.id}
              className={`${styles.card} ${isSelected ? styles.selected : ''}`}
              onClick={() => onSelect(isSelected ? null : costume.id)}
              role="option"
              aria-selected={isSelected}
              aria-label={`${costume.name}: ${costume.description}`}
              style={{ '--card-accent': costume.accent }}
            >
              <span className={styles.cardGlow} aria-hidden="true" />

              <img
                className={styles.costumeImage}
                src={costume.image}
                alt={costume.name}
                loading="lazy"
              />

              <span className={styles.name}>{costume.name}</span>
              <span className={styles.desc}>{costume.description}</span>

              <span className={styles.tags} aria-hidden="true">
                {costume.tags.map((tag) => (
                  <span key={tag} className={styles.tag}>{tag}</span>
                ))}
              </span>

              {isSelected && (
                <span className={styles.checkmark} aria-hidden="true">✓</span>
              )}
            </button>
          )
        })}
      </div>

      {selectedId && (
        <p className={styles.selectedNote} aria-live="polite">
          ✦ {COSTUMES.find(c => c.id === selectedId)?.name} selected — ready to transform!
        </p>
      )}
    </section>
  )
}
