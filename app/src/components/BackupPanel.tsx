import { ago } from '../lib/backup'
import type { Backup } from '../lib/useBackup'
import { Modal } from './Modal'

interface Props {
  backup: Backup
  count: number
  onImport: () => void
  onClose: () => void
}

const PERSIST_MESSAGES: Record<NonNullable<Backup['persist']>, string> = {
  persisted:
    '✓ Activée : le navigateur ne supprimera pas vos données de lui-même (un effacement manuel les supprime quand même).',
  'not-persisted':
    "Non accordée : en cas de manque de place, le navigateur pourrait effacer les données. Ajouter le site aux favoris aide Chrome à l'accorder.",
  unsupported: 'Non disponible dans ce navigateur.',
}

/**
 * Whether the browser protects the data from automatic deletion.
 * @param props - Backup state and actions.
 * @param props.backup - Backup state and actions.
 * @returns The section.
 */
function PersistSection({ backup }: { backup: Backup }) {
  return (
    <section className="backup-row">
      <div>
        <h3>Protection du navigateur</h3>
        <p className="hint">{backup.persist === null ? 'Vérification…' : PERSIST_MESSAGES[backup.persist]}</p>
      </div>
      {backup.persist === 'not-persisted' && (
        <button className="btn" onClick={() => void backup.retryPersist()}>
          Redemander
        </button>
      )}
    </section>
  )
}

/**
 * Download a backup file, or restore one.
 * @param props - Backup state and actions, number of applications and import handler.
 * @returns The section.
 */
function ManualSection({ backup, count, onImport }: Omit<Props, 'onClose'>) {
  return (
    <section className="backup-row">
      <div>
        <h3>Sauvegarde manuelle</h3>
        <p className="hint">
          {backup.state.lastBackupAt
            ? `Dernière sauvegarde : ${ago(backup.state.lastBackupAt)}.`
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
  )
}

/**
 * Explains the state of the automatic backup file.
 * @param props - Backup state.
 * @param props.backup - Backup state and actions.
 * @returns The explanation.
 */
function AutoStatus({ backup }: { backup: Backup }) {
  const { state, auto, autoSupported } = backup
  if (!autoSupported) {
    return (
      <p className="hint">
        Disponible sur Chrome et Edge (ordinateur) uniquement. Ici, utilisez la sauvegarde manuelle.
      </p>
    )
  }
  if (auto === 'active') {
    return (
      <p className="hint">
        ✓ Active : <strong>{state.autoFileName}</strong> est mis à jour à chaque modification
        {state.lastBackupAt ? ` (dernière écriture ${ago(state.lastBackupAt)})` : ''}. Placez-le dans un dossier
        synchronisé (Google Drive, OneDrive, Dropbox) pour l'avoir aussi hors de cet ordinateur.
      </p>
    )
  }
  if (auto === 'paused') {
    return (
      <p className="hint warn-text">
        En pause : le navigateur redemande l'autorisation d'écrire dans{' '}
        <strong>{state.autoFileName ?? 'le fichier'}</strong> (normal après un redémarrage).
      </p>
    )
  }
  return (
    <p className="hint">
      Choisissez un fichier une fois (idéalement dans un dossier Google Drive, OneDrive ou Dropbox) : il sera mis à jour
      tout seul à chaque modification.
    </p>
  )
}

/**
 * Automatic backup to a file chosen once (Chrome and Edge).
 * @param props - Backup state and actions.
 * @param props.backup - Backup state and actions.
 * @returns The section.
 */
function AutoSection({ backup }: { backup: Backup }) {
  const { auto, autoError, autoSupported } = backup
  return (
    <section className="backup-row">
      <div>
        <h3>Sauvegarde automatique dans un fichier</h3>
        <AutoStatus backup={backup} />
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
  )
}

/**
 * "Sauvegarde" dialog: where the data lives and how not to lose it.
 * @param props - Backup state and actions, number of applications, import and close handlers.
 * @returns The dialog.
 */
export function BackupPanel({ backup, count, onImport, onClose }: Props) {
  return (
    <Modal title="💾 Sauvegarde de vos données" onClose={onClose}>
      <p className="hint backup-intro">
        Vos {count} candidature(s), votre CV et vos réglages sont enregistrés{' '}
        <strong>uniquement dans ce navigateur</strong>, sur cet appareil. Ils disparaissent si vous effacez les «
        cookies et données de sites », en navigation privée, ou si vous changez de navigateur ou d'ordinateur. Gardez
        une sauvegarde à jour.
      </p>
      <PersistSection backup={backup} />
      <ManualSection backup={backup} count={count} onImport={onImport} />
      <AutoSection backup={backup} />
    </Modal>
  )
}
