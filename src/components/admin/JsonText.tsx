'use client'
/* A read-only `json` field as plain text. Payload's own field opens the Monaco editor, which it downloads from
   cdn.jsdelivr.net; the site loads nothing from outside except VK and Yandex (Ewan, 2026-12-22). */
import { FieldDescription, FieldLabel, useField } from '@payloadcms/ui'
import type { JSONFieldClientComponent } from 'payload'
import React from 'react'

import styles from './JsonText.module.css'

export const JsonText: JSONFieldClientComponent = ({ field, path }) => {
  const { value } = useField<unknown>({ path })
  return (
    <div className="field-type" id={`field-${path.replace(/\./g, '__')}`}>
      <FieldLabel label={field.label} path={path} />
      <pre className={styles.text}>{value == null ? '—' : JSON.stringify(value, null, 2)}</pre>
      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
