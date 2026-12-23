import { useEffect, useRef } from 'react'
import { ago } from '../lib/backup'
import type { Backup } from '../lib/useBackup'

interface Props {
  backup: Backup
  count: number
  onImport: () => void
  onClose: () => void
}

/**
 * "Sauvegarde" dialog: where the data lives and how not to lose it.
 * @param props - Backup state and actions, number of applications, import and close handlers.
 * @returns The dialog.
 */
export function BackupPanel({ backup, count, onImport, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])
  const { state, persist, auto, autoError, autoSupported } = backup

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && onClose()}
    >
      <div className="modal-body">
        <header className="modal-head">
          <h2>💾 Sauvegarde de tes données</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <p className="hint backup-intro">
          Tes {count} candidature(s), ton CV et tes réglages sont enregistrés{' '}
          <strong>uniquement dans ce navigateur</strong>, sur cet appareil. Ils disparaissent si tu effaces les «
          cookies et données de sites », en navigation privée, ou si tu changes de navigateur ou d'ordinateur. Garde une
          sauvegarde à jour.
        </p>

        <section className="backup-row">
          <div>
            <h3>Protection du navigateur</h3>
            <p className="hint">
              {persist === 'persisted' &&
                '✓ Activée : le navigateur ne supprimera pas tes données de lui-même (un effacement manuel les supprime quand même).'}
              {persist === 'not-persisted' &&
                "Non accordée : en cas de manque de place, le navigateur pourrait effacer les données. Ajouter le site aux favoris aide Chrome à l'accorder."}
              {persist === 'unsupported' && 'Non disponible dans ce navigateur.'}
              {persist === null && 'Vérification…'}
            </p>
          </div>
          {persist === 'not-persisted' && (
            <button className="btn" onClick={() => void backup.retryPersist()}>
              Redemander
            </button>
          )}
        </section>

        <section className="backup-row">
          <div>
            <h3>Sauvegarde manuelle</h3>
            <p className="hint">
              {state.lastBackupAt
                ? `Dernière sauvegarde : ${ago(state.lastBackupAt)}.`
                : 'Aucune sauvegarde pour l’instant.'}{' '}
              Un fichier JSON à garder (Drive, clé USB…) et à réimporter avec « Importer ».
            </p>
          </div>
          <div className="backup-actions">
            <button className="btn primary" onClick={backup.downloadBackup} disabled={count === 0}>
              Télécharger
            </button>
            <button className="btn ghost" onClick={onImport}>
              Importer
            </button>
          </div>
        </section>

        <section className="backup-row">
          <div>
            <h3>Sauvegarde automatique dans un fichier</h3>
            {!autoSupported ? (
              <p className="hint">
                Disponible sur Chrome et Edge (ordinateur) uniquement. Ici, utilise la sauvegarde manuelle.
              </p>
            ) : auto === 'active' ? (
              <p className="hint">
                ✓ Active : <strong>{state.autoFileName}</strong> est mis à jour à chaque modification
                {state.lastBackupAt ? ` (dernière écriture ${ago(state.lastBackupAt)})` : ''}. Place-le dans un dossier
                synchronisé (Google Drive, OneDrive, Dropbox) pour l'avoir aussi hors de cet ordinateur.
              </p>
            ) : auto === 'paused' ? (
              <p className="hint warn-text">
                En pause : le navigateur redemande l'autorisation d'écrire dans{' '}
                <strong>{state.autoFileName ?? 'le fichier'}</strong> (normal après un redémarrage).
              </p>
            ) : (
              <p className="hint">
                Choisis un fichier une fois (idéalement dans un dossier Google Drive, OneDrive ou Dropbox) : il sera mis
                à jour tout seul à chaque modification.
              </p>
            )}
            {autoError && <p className="hint warn-text">Écriture impossible : {autoError}</p>}
          </div>
          {autoSupported && (
            <div className="backup-actions">
              {auto === 'off' && (
                <button className="btn primary" onClick={() => void backup.enableAuto()}>
                  Choisir le fichier…
                </button>
              )}
              {auto === 'paused' && (
                <button className="btn primary" onClick={() => void backup.resumeAuto()}>
                  Reprendre
                </button>
              )}
              {auto !== 'off' && (
                <button className="btn ghost" onClick={() => void backup.stopAuto()}>
                  Arrêter
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </dialog>
  )
}
