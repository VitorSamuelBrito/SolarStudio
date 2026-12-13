import { db, type ProjectGeometry } from '../../database/db'
import { projectsRepo, versionsRepo } from '../../database/repos'

/** Versão = cópia da geometria (parâmetros, nunca objetos do Three.js) num instante. */
export const saveVersion = (projectId: string, label: string, geometry: ProjectGeometry) =>
  versionsRepo.create({ projectId, label, geometry: structuredClone(geometry) })

export async function deleteProject(id: string): Promise<void> {
  await db.transaction('rw', [db.projects, db.projectVersions, db.syncQueue, db.changeLog], async () => {
    for (const v of await db.projectVersions.where('projectId').equals(id).filter(x => !x.deletedAt).toArray()) await versionsRepo.remove(v.id)
    await projectsRepo.remove(id)
  })
}
