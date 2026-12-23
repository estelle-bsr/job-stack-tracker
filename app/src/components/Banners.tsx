import { ago } from '../lib/backup'
import type { Backup } from '../lib/useBackup'

/**
 * Asks to grant access to the backup file again.
 * @param props - Backup state and actions.
 * @param props.backup - Backup state and actions.
 * @returns The banner.
 */
function PausedBackupBanner({ backup }: { backup: Backup }) {
  return (
    <div className="banner backup-banner" role="status">
      <span>
        💾 La sauvegarde automatique dans <strong>{backup.state.autoFileName ?? 'votre fichier'}</strong> est en pause :
        le navigateur redemande l'autorisation.
      </span>
      <span className="banner-actions">
        <button className="btn tiny primary" onClick={() => void backup.resumeAuto()}>
          Reprendre
        </button>
      </span>
    </div>
  )
}

/**
 * Reminds to back up the data.
 * @param props - Backup state and actions, number of applications and backup panel opener.
 * @param props.backup - Backup state and actions.
 * @param props.count - Number of applications.
 * @param props.onOpenPanel - Opens the backup panel.
 * @returns The banner.
 */
function BackupReminder({ backup, count, onOpenPanel }: { backup: Backup; count: number; onOpenPanel: () => void }) {
  return (
    <div className="banner backup-banner" role="status">
      <span>
        💾{' '}
        {backup.state.lastBackupAt
          ? `Dernière sauvegarde ${ago(backup.state.lastBackupAt)}, et vous avez fait des modifications depuis.`
          : `Vos ${count} candidatures ne sont enregistrées que dans ce navigateur.`}{' '}
        Une sauvegarde évite de tout perdre si les données du navigateur sont effacées.
      </span>
      <span className="banner-actions">
        <button className="btn tiny primary" onClick={backup.downloadBackup}>
          Sauvegarder maintenant
        </button>
        {backup.autoSupported && (
          <button className="btn tiny" onClick={onOpenPanel}>
            Sauvegarde auto…
          </button>
        )}
        <button className="btn tiny ghost" onClick={backup.snooze}>
          Plus tard
        </button>
      </span>
    </div>
  )
}

/**
 * Backup banner, when the automatic backup is paused or a backup is due.
 * @param props - Backup state and actions, number of applications and backup panel opener.
 * @param props.backup - Backup state and actions.
 * @param props.count - Number of applications.
 * @param props.onOpenPanel - Opens the backup panel.
 * @returns The banner, or nothing.
 */
export function BackupBanner(props: { backup: Backup; count: number; onOpenPanel: () => void }) {
  if (props.backup.auto === 'paused') return <PausedBackupBanner backup={props.backup} />
  return props.backup.reminder ? <BackupReminder {...props} /> : null
}

/**
 * Shown while sample applications are in the tracker: one click removes them, and only them.
 * @param props - Number of samples and action.
 * @param props.count - Sample applications in the tracker.
 * @param props.onClear - Removes the samples.
 * @returns The banner, or nothing.
 */
export function DemoBanner({ count, onClear }: { count: number; onClear: () => void }) {
  if (!count) return null
  return (
    <div className="banner demo-banner" role="status">
      <span>
        👀 Vous regardez {count} candidature(s) d'exemple (entreprises fictives). Vos propres candidatures ne sont
        jamais effacées par ce bouton.
      </span>
      <span className="banner-actions">
        <button className="btn tiny primary" onClick={onClear}>
          Effacer les exemples et commencer
        </button>
      </span>
    </div>
  )
}

/**
 * Says how many applications need a follow-up; a click shows them.
 * @param props - Number of applications, delay and action.
 * @param props.count - Applications to follow up.
 * @param props.days - Days without an answer before a follow-up.
 * @param props.onShow - Shows them.
 * @returns The banner.
 */
export function FollowUpBanner({ count, days, onShow }: { count: number; days: number; onShow: () => void }) {
  return (
    <button className="banner" onClick={onShow}>
      ⏰ {count} candidature(s) sans réponse depuis {days} jours ou plus — voir les relances à faire
    </button>
  )
}
