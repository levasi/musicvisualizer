import { getUserFromEvent } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const user = await getUserFromEvent(event)
  return { user }
})
