import { extraWps } from './wps'
import { bundle3 } from './embedded3'
import { bundle4 } from './embedded4'
import { bundle5 } from './embedded5'
import { bundle6 } from './embedded6'
import type { Question } from '../../core/model'

export const additional: Record<'wps' | 'embedded', Question[]> = {
  wps: extraWps,
  embedded: [...bundle3, ...bundle4, ...bundle5, ...bundle6],
}
