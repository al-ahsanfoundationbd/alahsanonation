// Browser binding of the shared jamaat core (same code the Edge Functions use).
export {
  JAMAAT_KEYS, JAMAAT_LEADS, JAMAAT_REPEATS, JAMAAT_RESPONSES, RESPONSE_TRACKER_STATUS,
  isValidJamaatSpec, resolveJamaatSpec, effectiveSpec, jamaatTimesForDay, reminderOffsets,
} from "../../../supabase/functions/_shared/jamaatCore.js";
