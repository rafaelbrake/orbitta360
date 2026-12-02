import { notFound, redirect } from "next/navigation";
import { loadConfig, loadSegmentLeaders } from "@/lib/data";
import { homeFor, requireProfile } from "@/lib/session";

/** Acesso à consolidação de um segmento: o líder dele ou a Diretoria Corporativa. Os outros voltam para a própria área. */
export async function requireSegmentAccess(segmentId: string) {
  const { supabase, profile } = await requireProfile();
  const [config, leaders] = await Promise.all([loadConfig(supabase), loadSegmentLeaders(supabase)]);
  const segment = config.segments.find((s) => s.id === segmentId);
  if (!segment) notFound();
  const isAdmin = profile.role === "admin";
  const isLeader = (leaders.get(segmentId) ?? []).includes(profile.id);
  if (!isAdmin && !isLeader) redirect(homeFor(profile.role));
  return { supabase, profile, config, segment, isAdmin, isLeader };
}

/**
 * Acesso às telas de cadastro de cartões e combinações: a Diretoria (todos os segmentos) ou quem lidera algum segmento
 * (só os dele). Os outros voltam para a própria área.
 */
export async function requireValidationAccess() {
  const { supabase, profile } = await requireProfile();
  const [config, leaders] = await Promise.all([loadConfig(supabase), loadSegmentLeaders(supabase)]);
  const isAdmin = profile.role === "admin";
  const segments = config.segments.filter((s) => isAdmin || (leaders.get(s.id) ?? []).includes(profile.id));
  if (!segments.length) redirect(homeFor(profile.role));
  return { supabase, profile, config, segments, isAdmin };
}
