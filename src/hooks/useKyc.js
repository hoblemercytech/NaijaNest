
import { useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useSupabaseQuery, unwrap } from './useSupabaseQuery';

export function useMyKyc() {
  const { user } = useAuth();

  return useSupabaseQuery(
    () =>
      unwrap(
        supabase
          .from('kyc_submissions')
          .select(`
            id, full_name, phone, date_of_birth, address_line, city, state,
            status, submitted_at, reviewed_at, rejection_reason
          `)
          .eq('user_id', user.id)
          .maybeSingle()
      ),
    [user?.id],
    { enabled: !!user }
  );
}

export function useKycQueue(status = 'PENDING') {
  return useSupabaseQuery(async () => {
    let query = supabase
      .from('kyc_submissions')
      .select(`
        id, user_id, full_name, phone, date_of_birth, address_line, city, state,
        status, submitted_at, reviewed_at, rejection_reason,
        customer:profiles!kyc_submissions_user_id_fkey(id, member_id, full_name, email)
      `)
      .order('submitted_at', { ascending: true })
      .limit(100);

    if (status) query = query.eq('status', status);

    const { data, error } = await query;
    if (error) throw error;

    return data || [];
  }, [status]);
}

export function useKycActions() {
  const submitKyc = useCallback(async (userId, form) => {
    const { error } = await supabase.rpc('nn_submit_kyc', {
      p_full_name: form.fullName,
      p_phone: form.phone,
      p_date_of_birth: form.dateOfBirth,
      p_address_line: form.address,
      p_city: form.city || null,
      p_state: form.state || null,
    });

    if (error) throw error;
  }, []);

  const reviewKyc = useCallback(async (userId, approve, reason) => {
    const { error } = await supabase.rpc('nn_review_kyc', {
      p_user: userId,
      p_approve: approve,
      p_reason: reason || null,
    });

    if (error) throw error;
  }, []);

  return { submitKyc, reviewKyc };
}
