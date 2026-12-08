import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { apiRequest, apiUpload } from '../services/api';
import { ChoiceRow as FormChoiceRow, Field as FormField } from './FormFields';
import ClassPicker from './ClassPicker';
import TermPicker from './TermPicker';

const RELATIONSHIPS = ['Mother', 'Father', 'Guardian', 'Sponsor', 'Other'];
const DOCUMENT_TYPES = ['Birth Certificate', 'Report Card', 'Transfer Letter', 'Medical Form', 'Photo', 'Other'];
const OUTCOMES = ['Pending', 'Promoted', 'Repeated', 'Left'];
const SECTIONS = ['Guardians', 'Previous schools', 'Enrolment history', 'Activities', 'Documents'];

const emptyGuardian = primary => ({
  full_name: '', relationship: 'Mother', phone: '', alt_phone: '', email: '', occupation: '', address: '', national_id: '',
  is_primary_contact: primary, is_fee_payer: false,
});

export default function StudentRecordsPanel({ apiUrl, token, student, classes, terms, canManage, canManageActivities = canManage, onStudentUpdated }) {
  const studentId = student.student_id;
  const [section, setSection] = useState('Guardians');
  const [guardians, setGuardians] = useState(student.guardians || []);
  const [previousSchools, setPreviousSchools] = useState(student.previous_schools || []);
  const [enrolments, setEnrolments] = useState(student.enrolments || []);
  const [activities, setActivities] = useState(student.activities || []);
  const [documents, setDocuments] = useState(student.documents || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [guardianDraft, setGuardianDraft] = useState(() => emptyGuardian(!(student.guardians || []).length));
  const [editingGuardian, setEditingGuardian] = useState(null);
  const [schoolDraft, setSchoolDraft] = useState({ school_name: '', class_left: '', year_left: '', reason_for_leaving: '' });
  const [editingSchool, setEditingSchool] = useState(null);
  const [activityDraft, setActivityDraft] = useState({ activity_name: '', role_played: '', term_id: '', remarks: '' });
  const [editingActivity, setEditingActivity] = useState(null);
  const [enrolmentDraft, setEnrolmentDraft] = useState({ class_id: '', term_id: '', roll_number: '' });
  const [documentType, setDocumentType] = useState('Other');
  const [issuedDate, setIssuedDate] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setGuardians(student.guardians || []);
    setPreviousSchools(student.previous_schools || []);
    setEnrolments(student.enrolments || []);
    setActivities(student.activities || []);
    setDocuments(student.documents || []);
    setGuardianDraft(emptyGuardian(!(student.guardians || []).length));
    setError('');
    setNotice('');
  }, [student.student_id]);

  async function run(action, successMessage) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      if (successMessage) setNotice(successMessage);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveGuardian() {
    await run(async () => {
      if (editingGuardian) {
        const result = await apiRequest(apiUrl, `/students/${studentId}/guardians/${editingGuardian}`, { method: 'PATCH', token, body: guardianDraft });
        setGuardians(result.data);
      } else {
        await apiRequest(apiUrl, `/students/${studentId}/guardians`, { method: 'POST', token, body: guardianDraft });
        setGuardians(await fetchRows('guardians'));
      }
      setEditingGuardian(null);
      setGuardianDraft(emptyGuardian(false));
    }, editingGuardian ? 'Guardian details saved.' : 'Guardian added.');
  }

  function editGuardian(item) {
    setEditingGuardian(item.guardian_id);
    setGuardianDraft({
      full_name: item.full_name || '', relationship: item.relationship || 'Other', phone: item.phone || '',
      alt_phone: item.alt_phone || '', email: item.email || '', occupation: item.occupation || '',
      address: item.address || '', national_id: item.national_id || '',
      is_primary_contact: Boolean(Number(item.is_primary_contact)), is_fee_payer: Boolean(Number(item.is_fee_payer)),
    });
  }

  async function changeGuardianFlag(item, key, value) {
    await run(async () => {
      const result = await apiRequest(apiUrl, `/students/${studentId}/guardians/${item.guardian_id}`, {
        method: 'PATCH', token, body: { [key]: value },
      });
      setGuardians(result.data);
    }, key === 'is_primary_contact' ? 'Primary contact updated.' : 'Fee payer updated.');
  }

  function confirmDelete(message, action) {
    Alert.alert('Remove record?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: action },
    ]);
  }

  async function removeGuardian(item) {
    confirmDelete(`Remove ${item.full_name} from this student?`, () => run(async () => {
      const result = await apiRequest(apiUrl, `/students/${studentId}/guardians/${item.guardian_id}`, { method: 'DELETE', token });
      setGuardians(result.data);
    }, 'Guardian link removed.'));
  }

  async function savePreviousSchool() {
    await run(async () => {
      if (editingSchool) {
        const result = await apiRequest(apiUrl, `/students/${studentId}/previous-schools/${editingSchool}`, { method: 'PATCH', token, body: schoolDraft });
        setPreviousSchools(result.data);
      } else {
        await apiRequest(apiUrl, `/students/${studentId}/previous-schools`, { method: 'POST', token, body: schoolDraft });
        setPreviousSchools(await fetchRows('previous-schools'));
      }
      setEditingSchool(null);
      setSchoolDraft({ school_name: '', class_left: '', year_left: '', reason_for_leaving: '' });
    }, editingSchool ? 'Previous school updated.' : 'Previous school added.');
  }

  async function removePreviousSchool(item) {
    confirmDelete(`Remove ${item.school_name} from the school history?`, () => run(async () => {
      const result = await apiRequest(apiUrl, `/students/${studentId}/previous-schools/${item.history_id}`, { method: 'DELETE', token });
      setPreviousSchools(result.data);
    }, 'Previous school removed.'));
  }

  async function saveActivity() {
    await run(async () => {
      const body = { ...activityDraft, term_id: activityDraft.term_id || null };
      if (editingActivity) {
        const result = await apiRequest(apiUrl, `/students/${studentId}/activities/${editingActivity}`, { method: 'PATCH', token, body });
        setActivities(result.data);
      } else {
        await apiRequest(apiUrl, `/students/${studentId}/activities`, { method: 'POST', token, body });
        setActivities(await fetchRows('activities'));
      }
      setEditingActivity(null);
      setActivityDraft({ activity_name: '', role_played: '', term_id: '', remarks: '' });
    }, editingActivity ? 'Activity updated.' : 'Activity recorded.');
  }

  async function removeActivity(item) {
    confirmDelete(`Remove ${item.activity_name} from this student’s activities?`, () => run(async () => {
      const result = await apiRequest(apiUrl, `/students/${studentId}/activities/${item.activity_id}`, { method: 'DELETE', token });
      setActivities(result.data);
    }, 'Activity removed.'));
  }

  async function addEnrolment() {
    await run(async () => {
      await apiRequest(apiUrl, `/students/${studentId}/enrolments`, {
        method: 'POST', token,
        body: { ...enrolmentDraft, class_id: Number(enrolmentDraft.class_id), term_id: Number(enrolmentDraft.term_id) },
      });
      setEnrolments(await fetchRows('enrolments'));
      setEnrolmentDraft({ class_id: '', term_id: '', roll_number: '' });
      const updated = await apiRequest(apiUrl, `/students/${studentId}`, { token });
      onStudentUpdated?.(updated.data);
    }, 'Student enrolled in the selected term.');
  }

  async function updateEnrolmentOutcome(item, outcome) {
    await run(async () => {
      const result = await apiRequest(apiUrl, `/students/${studentId}/enrolments/${item.enrolment_id}`, { method: 'PATCH', token, body: { outcome } });
      setEnrolments(result.data);
    }, 'Term outcome updated.');
  }

  async function fetchRows(resource) {
    const result = await apiRequest(apiUrl, `/students/${studentId}/${resource}`, { token });
    return result.data;
  }

  async function pickAndUploadDocument() {
    setError('');
    setNotice('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      if (file.size && file.size > 10 * 1024 * 1024) throw new Error('Choose a file smaller than 10 MB.');
      setUploading(true);
      await apiUpload(apiUrl, `/students/${studentId}/documents`, {
        token,
        file,
        fields: { document_type: documentType, issued_date: issuedDate },
      });
      setDocuments(await fetchRows('documents'));
      setNotice('Document uploaded securely.');
      setIssuedDate('');
    } catch (uploadError) {
      setError(uploadError.message || 'Document upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function openDocument(item) {
    setBusy(true);
    setError('');
    try {
      const extension = ['pdf', 'jpg', 'png'].includes(String(item.file_extension).toLowerCase()) ? item.file_extension : 'pdf';
      const target = `${FileSystem.cacheDirectory}sims-document-${item.document_id}.${extension}`;
      const result = await FileSystem.downloadAsync(
        `${apiUrl.replace(/\/+$/, '')}/students/${studentId}/documents/${item.document_id}/download`,
        target,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await Sharing.shareAsync(result.uri, { dialogTitle: item.document_type });
    } catch (downloadError) {
      setError(downloadError.message || 'Could not open this document.');
    } finally {
      setBusy(false);
    }
  }

  async function removeDocument(item) {
    confirmDelete(`Delete the ${item.document_type} file from this student record?`, () => run(async () => {
      const result = await apiRequest(apiUrl, `/students/${studentId}/documents/${item.document_id}`, { method: 'DELETE', token });
      setDocuments(result.data);
    }, 'Document removed.'));
  }

  function toggleSection(name) {
    setSection(current => current === name ? '' : name);
    setError('');
    setNotice('');
  }

  function textField(label, value, onChangeText, placeholder, keyboardType) {
    return <Field label={label} value={value} onChangeText={onChangeText} placeholder={placeholder} keyboardType={keyboardType} />;
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Student records</Text>
      <Text style={styles.subtitle}>Manage the linked history and supporting records for this learner.</Text>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {!!notice && <Text style={styles.notice}>{notice}</Text>}
      {busy && <ActivityIndicator color="#176b5b" style={styles.spinner} />}

      {SECTIONS.map(name => {
        const expanded = section === name;
        const count = name === 'Guardians' ? guardians.length
          : name === 'Previous schools' ? previousSchools.length
            : name === 'Enrolment history' ? enrolments.length
              : name === 'Activities' ? activities.length : documents.length;
        return (
          <View key={name} style={styles.sectionCard}>
            <TouchableOpacity style={styles.sectionHeader} onPress={() => toggleSection(name)} accessibilityRole="button" accessibilityState={{ expanded }}>
              <View style={styles.sectionTitleWrap}>
                <Text style={styles.sectionTitle}>{name}</Text>
                <Text style={styles.sectionCount}>{count} record{count === 1 ? '' : 's'}</Text>
              </View>
              <Text style={styles.chevron}>{expanded ? '−' : '+'}</Text>
            </TouchableOpacity>
            {expanded && (
              <View style={styles.sectionBody}>
                {name === 'Guardians' && (
                  <>
                    {guardians.length === 0 && <Text style={styles.empty}>Add the learner’s primary parent or guardian.</Text>}
                    {guardians.map(item => (
                      <View key={item.guardian_id} style={styles.recordCard}>
                        <Text style={styles.recordTitle}>{item.full_name}</Text>
                        <Text style={styles.recordText}>{item.relationship} · {item.phone}</Text>
                        {!!item.alt_phone && <Text style={styles.recordText}>Alt: {item.alt_phone}</Text>}
                        {!!item.email && <Text style={styles.recordText}>{item.email}</Text>}
                        <View style={styles.badgeRow}>
                          {Boolean(Number(item.is_primary_contact)) && <Text style={styles.badge}>Primary contact</Text>}
                          {Boolean(Number(item.is_fee_payer)) && <Text style={styles.badge}>Fee payer</Text>}
                        </View>
                        {canManage && <View style={styles.rowActions}>
                          <SmallAction title="Edit" onPress={() => editGuardian(item)} />
                          {!Number(item.is_primary_contact) && <SmallAction title="Make primary" onPress={() => changeGuardianFlag(item, 'is_primary_contact', true)} />}
                          <SmallAction title={Number(item.is_fee_payer) ? 'Remove fee payer' : 'Set fee payer'} onPress={() => changeGuardianFlag(item, 'is_fee_payer', !Number(item.is_fee_payer))} />
                          {guardians.length > 1 && <SmallAction title="Remove" danger onPress={() => removeGuardian(item)} />}
                        </View>}
                      </View>
                    ))}
                    {canManage && <View style={styles.formCard}>
                      <Text style={styles.formTitle}>{editingGuardian ? 'Edit guardian' : 'Add a guardian'}</Text>
                      {textField('Full name', guardianDraft.full_name, v => setGuardianDraft(current => ({ ...current, full_name: v })))}
                      <ChoiceRow label="Relationship" choices={RELATIONSHIPS} value={guardianDraft.relationship} onChange={v => setGuardianDraft(current => ({ ...current, relationship: v }))} />
                      {textField('Phone', guardianDraft.phone, v => setGuardianDraft(current => ({ ...current, phone: v })), undefined, 'phone-pad')}
                      {textField('Alternative phone (optional)', guardianDraft.alt_phone, v => setGuardianDraft(current => ({ ...current, alt_phone: v })), undefined, 'phone-pad')}
                      {textField('Email (optional)', guardianDraft.email, v => setGuardianDraft(current => ({ ...current, email: v })), 'name@example.com', 'email-address')}
                      {textField('Occupation (optional)', guardianDraft.occupation, v => setGuardianDraft(current => ({ ...current, occupation: v })))}
                      {textField('Address (optional)', guardianDraft.address, v => setGuardianDraft(current => ({ ...current, address: v })))}
                      <ToggleLine label="Primary contact" value={guardianDraft.is_primary_contact} onPress={() => setGuardianDraft(current => ({ ...current, is_primary_contact: !current.is_primary_contact }))} />
                      <ToggleLine label="Fee payer" value={guardianDraft.is_fee_payer} onPress={() => setGuardianDraft(current => ({ ...current, is_fee_payer: !current.is_fee_payer }))} />
                      <ActionButton title={editingGuardian ? 'Save guardian' : 'Add guardian'} onPress={saveGuardian} disabled={busy} />
                      {editingGuardian && <ActionButton title="Cancel edit" secondary onPress={() => { setEditingGuardian(null); setGuardianDraft(emptyGuardian(false)); }} />}
                    </View>}
                  </>
                )}

                {name === 'Previous schools' && (
                  <>
                    {previousSchools.map(item => <View key={item.history_id} style={styles.recordCard}>
                      <Text style={styles.recordTitle}>{item.school_name}</Text>
                      <Text style={styles.recordText}>{[item.class_left && `Class ${item.class_left}`, item.year_left].filter(Boolean).join(' · ') || 'Year and last class not recorded'}</Text>
                      {!!item.reason_for_leaving && <Text style={styles.recordText}>{item.reason_for_leaving}</Text>}
                      {canManage && <View style={styles.rowActions}>
                        <SmallAction title="Edit" onPress={() => { setEditingSchool(item.history_id); setSchoolDraft({ school_name: item.school_name || '', class_left: item.class_left || '', year_left: item.year_left || '', reason_for_leaving: item.reason_for_leaving || '' }); }} />
                        <SmallAction title="Remove" danger onPress={() => removePreviousSchool(item)} />
                      </View>}
                    </View>)}
                    {canManage && <View style={styles.formCard}>
                      <Text style={styles.formTitle}>{editingSchool ? 'Edit previous school' : 'Add previous school'}</Text>
                      {textField('School name', schoolDraft.school_name, v => setSchoolDraft(current => ({ ...current, school_name: v })))}
                      {textField('Class left (optional)', schoolDraft.class_left, v => setSchoolDraft(current => ({ ...current, class_left: v })))}
                      {textField('Year left (optional)', schoolDraft.year_left, v => setSchoolDraft(current => ({ ...current, year_left: v })))}
                      {textField('Reason for leaving (optional)', schoolDraft.reason_for_leaving, v => setSchoolDraft(current => ({ ...current, reason_for_leaving: v })))}
                      <ActionButton title={editingSchool ? 'Save school' : 'Add school'} onPress={savePreviousSchool} disabled={busy} />
                      {editingSchool && <ActionButton title="Cancel edit" secondary onPress={() => { setEditingSchool(null); setSchoolDraft({ school_name: '', class_left: '', year_left: '', reason_for_leaving: '' }); }} />}
                    </View>}
                    {!previousSchools.length && !canManage && <Text style={styles.empty}>No previous-school history has been recorded.</Text>}
                  </>
                )}

                {name === 'Enrolment history' && (
                  <>
                    <Text style={styles.helper}>Record each class and term so promotion and repetition history is retained.</Text>
                    {enrolments.map(item => <View key={item.enrolment_id} style={styles.recordCard}>
                      <Text style={styles.recordTitle}>{item.class_name}{item.stream ? ` · ${item.stream}` : ''}</Text>
                      <Text style={styles.recordText}>{item.academic_year} · {item.term_name}{item.roll_number ? ` · Roll ${item.roll_number}` : ''}</Text>
                      {canManage ? <ChoiceRow label="Term outcome" choices={OUTCOMES} value={item.outcome} onChange={value => updateEnrolmentOutcome(item, value)} /> : <Text style={styles.recordText}>Outcome: {item.outcome}</Text>}
                    </View>)}
                    {!enrolments.length && <Text style={styles.empty}>No term enrolments are recorded yet.</Text>}
                    {canManage && <View style={styles.formCard}>
                      <Text style={styles.formTitle}>Enroll in a class and term</Text>
                      {classes.length ? <ClassPicker label="Class" classes={classes} value={enrolmentDraft.class_id} onChange={value => setEnrolmentDraft(current => ({ ...current, class_id: value }))} /> : <Text style={styles.empty}>Add classes before recording enrolments.</Text>}
                      {terms.length ? <TermPicker label="Term" terms={terms} value={enrolmentDraft.term_id} onChange={value => setEnrolmentDraft(current => ({ ...current, term_id: value }))} /> : <Text style={styles.empty}>Add academic terms before recording enrolments.</Text>}
                      {textField('Roll number (optional)', enrolmentDraft.roll_number, v => setEnrolmentDraft(current => ({ ...current, roll_number: v })))}
                      <ActionButton title="Save enrolment" onPress={addEnrolment} disabled={busy || !enrolmentDraft.class_id || !enrolmentDraft.term_id || student.status !== 'Active'} />
                      {student.status !== 'Active' && <Text style={styles.helper}>Only active students can be enrolled.</Text>}
                    </View>}
                  </>
                )}

                {name === 'Activities' && (
                  <>
                    {activities.map(item => <View key={item.activity_id} style={styles.recordCard}>
                      <Text style={styles.recordTitle}>{item.activity_name}</Text>
                      <Text style={styles.recordText}>{[item.role_played, item.academic_year && `${item.academic_year} ${item.term_name}`].filter(Boolean).join(' · ') || 'Participation recorded'}</Text>
                      {!!item.remarks && <Text style={styles.recordText}>{item.remarks}</Text>}
                      {canManage && <View style={styles.rowActions}>
                        <SmallAction title="Edit" onPress={() => { setEditingActivity(item.activity_id); setActivityDraft({ activity_name: item.activity_name || '', role_played: item.role_played || '', term_id: item.term_id ? String(item.term_id) : '', remarks: item.remarks || '' }); }} />
                        <SmallAction title="Remove" danger onPress={() => removeActivity(item)} />
                      </View>}
                    </View>)}
                    {!activities.length && <Text style={styles.empty}>No co-curricular activities are recorded.</Text>}
                    {canManageActivities && <View style={styles.formCard}>
                      <Text style={styles.formTitle}>{editingActivity ? 'Edit activity' : 'Record an activity'}</Text>
                      {textField('Activity name', activityDraft.activity_name, v => setActivityDraft(current => ({ ...current, activity_name: v })))}
                      {textField('Role (optional)', activityDraft.role_played, v => setActivityDraft(current => ({ ...current, role_played: v })))}
                      {terms.length > 0 && <TermPicker label="Term" terms={terms} value={activityDraft.term_id} optional onChange={value => setActivityDraft(current => ({ ...current, term_id: value }))} />}
                      {textField('Remarks (optional)', activityDraft.remarks, v => setActivityDraft(current => ({ ...current, remarks: v })))}
                      <ActionButton title={editingActivity ? 'Save activity' : 'Add activity'} onPress={saveActivity} disabled={busy} />
                      {editingActivity && <ActionButton title="Cancel edit" secondary onPress={() => { setEditingActivity(null); setActivityDraft({ activity_name: '', role_played: '', term_id: '', remarks: '' }); }} />}
                    </View>}
                  </>
                )}

                {name === 'Documents' && (
                  <>
                    {documents.map(item => <View key={item.document_id} style={styles.recordCard}>
                      <Text style={styles.recordTitle}>{item.document_type}</Text>
                      <Text style={styles.recordText}>{item.issued_date ? `Issued ${item.issued_date}` : 'Issue date not recorded'}</Text>
                      <View style={styles.rowActions}>
                        <SmallAction title="Open / share" onPress={() => openDocument(item)} />
                        {canManage && <SmallAction title="Delete" danger onPress={() => removeDocument(item)} />}
                      </View>
                    </View>)}
                    {!documents.length && <Text style={styles.empty}>No documents have been attached to this student.</Text>}
                    {canManage && <View style={styles.formCard}>
                      <Text style={styles.formTitle}>Attach a document</Text>
                      <Text style={styles.helper}>PDF, JPEG, or PNG · maximum 10 MB. Files are stored in a protected server folder.</Text>
                      <ChoiceRow label="Document type" choices={DOCUMENT_TYPES} value={documentType} onChange={setDocumentType} />
                      {textField('Issue date (optional, YYYY-MM-DD)', issuedDate, setIssuedDate, '2026-01-12')}
                      <ActionButton title={uploading ? 'Uploading…' : 'Choose file and upload'} onPress={pickAndUploadDocument} disabled={uploading || busy} />
                    </View>}
                  </>
                )}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Field(props) {
  return <FormField {...props} styles={styles} />;
}

function ChoiceRow(props) {
  return <FormChoiceRow {...props} styles={styles} />;
}

function SmallAction({ title, onPress, danger = false }) {
  return <TouchableOpacity onPress={onPress} style={[styles.smallAction, danger && styles.smallActionDanger]} accessibilityRole="button"><Text style={[styles.smallActionText, danger && styles.smallActionDangerText]}>{title}</Text></TouchableOpacity>;
}

function ToggleLine({ label, value, onPress }) {
  return <TouchableOpacity onPress={onPress} style={styles.toggleLine} accessibilityRole="checkbox" accessibilityState={{ checked: value }}><Text style={styles.recordText}>{label}</Text><Text style={styles.toggleValue}>{value ? 'Yes' : 'No'}</Text></TouchableOpacity>;
}

function ActionButton({ title, onPress, disabled = false, secondary = false }) {
  return <TouchableOpacity onPress={onPress} disabled={disabled} style={[styles.actionButton, secondary && styles.actionButtonSecondary, disabled && styles.disabled]} accessibilityRole="button"><Text style={[styles.actionButtonText, secondary && styles.actionButtonTextSecondary]}>{title}</Text></TouchableOpacity>;
}

const styles = StyleSheet.create({
  wrap: { marginTop: 18 },
  title: { color: '#163b37', fontSize: 19, fontWeight: '700', marginBottom: 4 },
  subtitle: { color: '#667386', lineHeight: 20, marginBottom: 12 },
  error: { color: '#9b2424', backgroundColor: '#fdeaea', padding: 10, borderRadius: 8, marginBottom: 10 },
  notice: { color: '#176b5b', backgroundColor: '#e6f3ef', padding: 10, borderRadius: 8, marginBottom: 10 },
  spinner: { marginBottom: 10 },
  sectionCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e3e8ed', borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  sectionHeader: { minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitleWrap: { flex: 1 },
  sectionTitle: { color: '#163b37', fontSize: 16, fontWeight: '700' },
  sectionCount: { color: '#7a8797', fontSize: 12, marginTop: 3 },
  chevron: { color: '#176b5b', fontSize: 24, fontWeight: '500', paddingHorizontal: 4 },
  sectionBody: { borderTopWidth: 1, borderTopColor: '#edf0f3', padding: 12 },
  empty: { color: '#6b7788', lineHeight: 20, marginBottom: 10 },
  helper: { color: '#6b7788', lineHeight: 19, fontSize: 13, marginBottom: 10 },
  recordCard: { borderWidth: 1, borderColor: '#e8edf0', borderRadius: 10, padding: 12, marginBottom: 10, backgroundColor: '#fbfcfc' },
  recordTitle: { color: '#1f2b37', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  recordText: { color: '#667386', fontSize: 13, lineHeight: 19, marginBottom: 3 },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 5 },
  badge: { color: '#176b5b', backgroundColor: '#e6f3ef', fontSize: 11, fontWeight: '700', overflow: 'hidden', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 8 },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  smallAction: { borderWidth: 1, borderColor: '#cbd8d5', borderRadius: 7, paddingVertical: 6, paddingHorizontal: 9 },
  smallActionDanger: { borderColor: '#e9c5c5' },
  smallActionText: { color: '#176b5b', fontSize: 12, fontWeight: '700' },
  smallActionDangerText: { color: '#a33232' },
  formCard: { backgroundColor: '#f8faf9', borderRadius: 10, padding: 12, marginTop: 2, marginBottom: 8 },
  formTitle: { color: '#163b37', fontSize: 15, fontWeight: '700', marginBottom: 10 },
  field: { marginBottom: 11 },
  label: { color: '#354253', fontSize: 13, fontWeight: '600', marginBottom: 5 },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#cbd4dc', borderRadius: 8, backgroundColor: '#fff', color: '#1e2935', paddingHorizontal: 11, fontSize: 15 },
  choices: { gap: 7, paddingVertical: 2 },
  choice: { borderWidth: 1, borderColor: '#cbd4dc', backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 17 },
  choiceSelected: { borderColor: '#176b5b', backgroundColor: '#e6f3ef' },
  choiceText: { color: '#354253', fontSize: 12 },
  choiceTextSelected: { color: '#176b5b', fontWeight: '700' },
  toggleLine: { minHeight: 40, borderWidth: 1, borderColor: '#e1e8e5', borderRadius: 8, paddingHorizontal: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleValue: { color: '#176b5b', fontWeight: '700' },
  actionButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: '#176b5b', borderRadius: 8, paddingHorizontal: 12, marginTop: 5, marginBottom: 6 },
  actionButtonSecondary: { borderWidth: 1, borderColor: '#176b5b', backgroundColor: '#fff' },
  actionButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  actionButtonTextSecondary: { color: '#176b5b' },
  disabled: { opacity: 0.55 },
});
