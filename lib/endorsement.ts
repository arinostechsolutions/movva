import {sql} from "drizzle-orm"
const minimum = Number(process.env.RECOMMENDATION_BADGE_MIN || 1)
export const recommendationMinimum = Number.isSafeInteger(minimum) && minimum > 0 ? minimum : 1
export const available = sql`e.registration <> 'Cancelado' and not coalesce((e.info->>'unconfirmed')::boolean,false)`
export const recommended = sql`(${available} and (select count(*) from ambassador_recommendations ar
 join ambassadors am on am.athlete=ar.athlete where ar.event_id=e.id and am.active and am.published) >= ${recommendationMinimum})`
