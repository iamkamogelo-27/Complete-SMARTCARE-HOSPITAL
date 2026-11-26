import { supabase } from '../lib/supabase';

export async function getPatientByPhone(phone) {
  const { data, error } = await supabase
    .from('patients')
    .select('*')
    .eq('phone', phone)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function registerPatient(formData) {
  const payload = {
    name: formData.name,
    id_number: formData.idNumber,
    phone: formData.phone,
    age: Number(formData.age) || null,
    email: formData.email || null
  };

  const { data, error } = await supabase
    .from('patients')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function checkInOrRegister(formData) {
  let patient = await getPatientByPhone(formData.phone);
  if (!patient) {
    patient = await registerPatient(formData);
  }
  return patient;
}
