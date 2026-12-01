// Supabase Edge Function: escalate-overdue
// Runs hourly via pg_cron to detect overdue assigned complaints,
// write escalation_records, increase priority, and notify officers.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const NEXT_PRIORITY: Record<string, string> = {
  low: 'medium',
  medium: 'high',
  high: 'critical',
  critical: 'critical',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const nowIso = new Date().toISOString();

    // Find assigned/in-progress/reopened complaints past their deadline
    const { data: overdue, error } = await supabase
      .from('complaints')
      .select('id, code, title, priority, officer_id, deadline')
      .in('status', ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'])
      .lt('deadline', nowIso)
      .is('closed_at', null);

    if (error) throw error;

    const { data: municipalOfficers } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', 'municipal_officer');

    let escalatedCount = 0;

    for (const c of overdue ?? []) {
      // Avoid duplicate escalations within the same 12-hour window
      const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
      const { data: recentEsc } = await supabase
        .from('escalation_records')
        .select('id')
        .eq('complaint_id', c.id)
        .gte('escalated_at', twelveHoursAgo)
        .limit(1);

      if (recentEsc && recentEsc.length > 0) continue;

      const newPriority = NEXT_PRIORITY[c.priority] ?? 'critical';
      await supabase
        .from('complaints')
        .update({ priority: newPriority })
        .eq('id', c.id);

      const primaryMo = municipalOfficers?.[0]?.id ?? null;
      await supabase.from('escalation_records').insert({
        complaint_id: c.id,
        escalated_at: nowIso,
        reason: `Deadline (${c.deadline}) exceeded without resolution. Priority escalated to ${newPriority}.`,
        escalated_to: primaryMo,
      });

      // Notify Municipal Officers
      for (const mo of municipalOfficers ?? []) {
        await supabase.from('notifications').insert({
          user_id: mo.id,
          complaint_id: c.id,
          type: 'overdue',
          message: `OVERDUE ESCALATION: Complaint ${c.code} ("${c.title}") passed its deadline. Priority raised to ${newPriority.toUpperCase()}.`,
        });
      }

      // Notify assigned Field Officer
      if (c.officer_id) {
        await supabase.from('notifications').insert({
          user_id: c.officer_id,
          complaint_id: c.id,
          type: 'overdue',
          message: `OVERDUE ALERT: Task ${c.code} has exceeded its deadline and was escalated to ${newPriority.toUpperCase()} priority.`,
        });
      }

      escalatedCount++;
    }

    return new Response(
      JSON.stringify({ ok: true, checked: overdue?.length ?? 0, escalated: escalatedCount }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: (err as Error).message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
