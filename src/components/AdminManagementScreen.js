import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiRequest } from '../services/api';
import { ChoiceRow as FormChoiceRow, Field as FormField } from './FormFields';

const TABS = ['Staff', 'Accounts', 'Class assignments'];
const ROLES = ['Administrator', 'Head Teacher', 'Class Teacher', 'Records Officer'];
const STAFF_TYPES = ['Teaching', 'Non-Teaching', 'Administration'];
const GENDERS = ['Female', 'Male'];
const STAFF_STATUSES = ['Active', 'On Leave', 'Suspended', 'Exited'];

const emptyStaff = () => ({ staff_no: '', first_name: '', last_name: '', gender: 'Female', phone: '', email: '', staff_type: 'Teaching', status: 'Active' });
const emptyUser = () => ({ username: '', full_name: '', password: '', role: 'Records Officer', linked_id: '', is_active: true });

export default function AdminManagementScreen({ apiUrl, token }) {
  const [tab, setTab] = useState('Staff');
  const [staff, setStaff] = useState([]);
  const [users, setUsers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [staffDraft, setStaffDraft] = useState(emptyStaff);
  const [editingStaff, setEditingStaff] = useState(null);
  const [userDraft, setUserDraft] = useState(emptyUser);
  const [editingUser, setEditingUser] = useState(null);
  const [classAssignments, setClassAssignments] = useState({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [staffResult, userResult, classResult] = await Promise.all([
        apiRequest(apiUrl, '/admin/staff', { token }),
        apiRequest(apiUrl, '/admin/users', { token }),
        apiRequest(apiUrl, '/classes', { token }),
      ]);
      setStaff(staffResult.data);
      setUsers(userResult.data);
      setClasses(classResult.data);
      setClassAssignments(Object.fromEntries(classResult.data.map(item => [item.class_id, item.class_teacher_id ? String(item.class_teacher_id) : ''])));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token]);

  useEffect(() => { loadAll(); }, [loadAll]);

  async function run(action, message) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      await loadAll();
      setNotice(message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function submitStaff() {
    run(async () => {
      if (editingStaff) {
        await apiRequest(apiUrl, `/admin/staff/${editingStaff}`, { method: 'PATCH', token, body: { status: staffDraft.status } });
      } else {
        await apiRequest(apiUrl, '/admin/staff', {
          method: 'POST', token,
          body: { ...staffDraft, phone: staffDraft.phone || null, email: staffDraft.email || null },
        });
      }
      setStaffDraft(emptyStaff());
      setEditingStaff(null);
    }, editingStaff ? 'Staff status updated.' : 'Staff member added.');
  }

  function submitUser() {
    run(async () => {
      const body = {
        full_name: userDraft.full_name.trim(),
        role: userDraft.role,
        linked_id: userDraft.role === 'Class Teacher' ? Number(userDraft.linked_id) : null,
        is_active: Boolean(userDraft.is_active),
      };
      if (editingUser) {
        if (userDraft.password) body.password = userDraft.password;
        await apiRequest(apiUrl, `/admin/users/${editingUser}`, { method: 'PATCH', token, body });
      } else {
        await apiRequest(apiUrl, '/admin/users', {
          method: 'POST', token,
          body: { ...body, username: userDraft.username.trim(), password: userDraft.password },
        });
      }
      setUserDraft(emptyUser());
      setEditingUser(null);
    }, editingUser ? 'Account updated.' : 'Account created.');
  }

  function saveClassTeacher(classId) {
    run(async () => {
      await apiRequest(apiUrl, `/admin/classes/${classId}/teacher`, {
        method: 'PATCH', token,
        body: { class_teacher_id: classAssignments[classId] ? Number(classAssignments[classId]) : null },
      });
    }, 'Class-teacher assignment saved.');
  }

  const teachingStaff = staff.filter(item => item.staff_type === 'Teaching' && item.status === 'Active');
  const staffChoices = [{ staff_id: '', label: 'Unassigned' }, ...teachingStaff.map(item => ({
    staff_id: String(item.staff_id), label: `${item.first_name} ${item.last_name} · ${item.staff_no}`,
  }))];
  const activeChoices = [{ value: true, label: 'Active' }, { value: false, label: 'Disabled' }];

  return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.heading}>Staff and access</Text>
    <Text style={styles.help}>Create staff records, give users role-based logins, and assign teaching staff to classes. Passwords are stored as secure hashes.</Text>
    {!!error && <Text style={styles.error}>{error}</Text>}
    {!!notice && <Text style={styles.notice}>{notice}</Text>}
    <View style={styles.tabs}>{TABS.map(item => <TouchableOpacity key={item} onPress={() => { setTab(item); setError(''); setNotice(''); }} style={[styles.tab, tab === item && styles.tabSelected]}><Text style={[styles.tabText, tab === item && styles.tabTextSelected]}>{item}</Text></TouchableOpacity>)}</View>
    {loading ? <ActivityIndicator color="#176b5b" style={styles.loading} /> : <>
      {tab === 'Staff' && <>
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>{editingStaff ? 'Update staff status' : 'Add staff member'}</Text>
          {!editingStaff && <>
            <Field label="Staff number" value={staffDraft.staff_no} onChangeText={v => setStaffDraft(current => ({ ...current, staff_no: v }))} />
            <Field label="First name" value={staffDraft.first_name} onChangeText={v => setStaffDraft(current => ({ ...current, first_name: v }))} />
            <Field label="Last name" value={staffDraft.last_name} onChangeText={v => setStaffDraft(current => ({ ...current, last_name: v }))} />
            <ChoiceRow label="Gender" choices={GENDERS} value={staffDraft.gender} onChange={v => setStaffDraft(current => ({ ...current, gender: v }))} />
            <ChoiceRow label="Staff type" choices={STAFF_TYPES} value={staffDraft.staff_type} onChange={v => setStaffDraft(current => ({ ...current, staff_type: v }))} />
            <Field label="Phone (optional)" value={staffDraft.phone} onChangeText={v => setStaffDraft(current => ({ ...current, phone: v }))} keyboardType="phone-pad" />
            <Field label="Email (optional)" value={staffDraft.email} onChangeText={v => setStaffDraft(current => ({ ...current, email: v }))} keyboardType="email-address" autoCapitalize="none" />
          </>}
          {editingStaff && <ChoiceRow label="Employment status" choices={STAFF_STATUSES} value={staffDraft.status} onChange={v => setStaffDraft(current => ({ ...current, status: v }))} />}
          <Button title={busy ? 'Saving…' : editingStaff ? 'Save status' : 'Add staff'} onPress={submitStaff} disabled={busy} />
          {editingStaff && <Button title="Cancel" secondary onPress={() => { setEditingStaff(null); setStaffDraft(emptyStaff()); }} />}
        </View>
        <Text style={styles.sectionTitle}>Staff directory · {staff.length}</Text>
        {staff.map(item => <View key={item.staff_id} style={styles.card}>
          <Text style={styles.cardTitle}>{item.first_name} {item.last_name}</Text>
          <Text style={styles.cardText}>{item.staff_no} · {item.staff_type} · {item.status}</Text>
          {!!item.phone && <Text style={styles.cardText}>{item.phone}</Text>}
          <SmallButton title="Change status" onPress={() => { setEditingStaff(item.staff_id); setStaffDraft({ ...emptyStaff(), status: item.status }); }} />
        </View>)}
        {!staff.length && <Text style={styles.help}>No staff records yet. Add teaching staff before creating Class Teacher accounts.</Text>}
      </>}

      {tab === 'Accounts' && <>
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>{editingUser ? `Edit ${userDraft.username}` : 'Create account'}</Text>
          {!editingUser && <Field label="Username" value={userDraft.username} onChangeText={v => setUserDraft(current => ({ ...current, username: v }))} autoCapitalize="none" autoCorrect={false} />}
          <Field label="Full name" value={userDraft.full_name} onChangeText={v => setUserDraft(current => ({ ...current, full_name: v }))} />
          <ChoiceRow label="Role" choices={ROLES} value={userDraft.role} onChange={v => setUserDraft(current => ({ ...current, role: v, linked_id: v === 'Class Teacher' ? current.linked_id : '' }))} />
          {userDraft.role === 'Class Teacher' && <ChoiceRow label="Linked teaching staff" choices={staffChoices} value={userDraft.linked_id} onChange={v => setUserDraft(current => ({ ...current, linked_id: String(v) }))} getValue={item => item.staff_id} getLabel={item => item.label} />}
          <Field label={editingUser ? 'New password (optional)' : 'Password (minimum 12 characters)'} value={userDraft.password} onChangeText={v => setUserDraft(current => ({ ...current, password: v }))} secureTextEntry autoCapitalize="none" autoCorrect={false} />
          {editingUser && <ChoiceRow label="Account status" choices={activeChoices} value={userDraft.is_active} onChange={v => setUserDraft(current => ({ ...current, is_active: v }))} getValue={item => item.value} getLabel={item => item.label} />}
          <Button title={busy ? 'Saving…' : editingUser ? 'Save account' : 'Create account'} onPress={submitUser} disabled={busy || !teachingStaff.length && userDraft.role === 'Class Teacher'} />
          {editingUser && <Button title="Cancel" secondary onPress={() => { setEditingUser(null); setUserDraft(emptyUser()); }} />}
          {userDraft.role === 'Class Teacher' && !teachingStaff.length && <Text style={styles.help}>Add an active teaching staff record first.</Text>}
        </View>
        <Text style={styles.sectionTitle}>User accounts · {users.length}</Text>
        {users.map(item => <View key={item.user_id} style={styles.card}>
          <Text style={styles.cardTitle}>{item.full_name}</Text>
          <Text style={styles.cardText}>@{item.username} · {item.role} · {Number(item.is_active) ? 'Active' : 'Disabled'}</Text>
          {item.role === 'Class Teacher' && <Text style={styles.cardText}>Staff: {item.staff_first_name ? `${item.staff_first_name} ${item.staff_last_name}` : 'Not linked'}</Text>}
          <SmallButton title="Edit account" onPress={() => {
            setEditingUser(item.user_id);
            setUserDraft({ username: item.username, full_name: item.full_name, password: '', role: item.role, linked_id: item.linked_id ? String(item.linked_id) : '', is_active: Boolean(Number(item.is_active)) });
          }} />
        </View>)}
      </>}

      {tab === 'Class assignments' && <>
        <Text style={styles.help}>Assign one active teaching staff member to each class. Class Teacher accounts can then access students in their assigned classes.</Text>
        {!classes.length && <Text style={styles.help}>No classes are configured.</Text>}
        {classes.map(item => <View key={item.class_id} style={styles.card}>
          <Text style={styles.cardTitle}>{item.school_level} · {item.class_name}{item.stream ? ` · ${item.stream}` : ''}</Text>
          <ChoiceRow label="Class teacher" choices={staffChoices} value={classAssignments[item.class_id] || ''} onChange={v => setClassAssignments(current => ({ ...current, [item.class_id]: String(v) }))} getValue={option => option.staff_id} getLabel={option => option.label} />
          <Button title="Save assignment" onPress={() => saveClassTeacher(item.class_id)} disabled={busy} />
        </View>)}
      </>}
    </>}
  </ScrollView>;
}

function Field(props) { return <FormField {...props} styles={styles} />; }
function ChoiceRow(props) { return <FormChoiceRow {...props} styles={styles} />; }
function Button({ title, onPress, disabled, secondary = false }) {
  return <TouchableOpacity onPress={onPress} disabled={disabled} style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}><Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text></TouchableOpacity>;
}
function SmallButton({ title, onPress }) { return <TouchableOpacity onPress={onPress} style={styles.smallButton}><Text style={styles.smallButtonText}>{title}</Text></TouchableOpacity>; }

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  heading: { color: '#163b37', fontSize: 22, fontWeight: '800', marginBottom: 6 },
  help: { color: '#667386', lineHeight: 20, marginBottom: 12 },
  error: { color: '#9b2424', backgroundColor: '#fdeaea', padding: 11, borderRadius: 8, marginBottom: 10 },
  notice: { color: '#176b5b', backgroundColor: '#e6f3ef', padding: 11, borderRadius: 8, marginBottom: 10 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 14 },
  tab: { borderWidth: 1, borderColor: '#cbd4dc', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff' },
  tabSelected: { borderColor: '#176b5b', backgroundColor: '#e6f3ef' },
  tabText: { color: '#506071', fontWeight: '600' },
  tabTextSelected: { color: '#176b5b', fontWeight: '700' },
  loading: { margin: 20 },
  formCard: { backgroundColor: '#f7f9f8', borderRadius: 11, padding: 14, marginBottom: 16 },
  formTitle: { color: '#163b37', fontSize: 17, fontWeight: '700', marginBottom: 10 },
  sectionTitle: { color: '#163b37', fontSize: 17, fontWeight: '700', marginBottom: 9 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e3e8ed', borderRadius: 10, padding: 13, marginBottom: 10 },
  cardTitle: { color: '#1f2b37', fontWeight: '700', fontSize: 15, marginBottom: 5 },
  cardText: { color: '#667386', fontSize: 13, marginBottom: 4 },
  smallButton: { alignSelf: 'flex-start', marginTop: 8, borderWidth: 1, borderColor: '#cbd8d5', borderRadius: 7, paddingVertical: 6, paddingHorizontal: 10 },
  smallButtonText: { color: '#176b5b', fontWeight: '600' },
  field: { marginBottom: 13 },
  label: { color: '#354253', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#cbd4dd', borderRadius: 8, backgroundColor: '#fff', color: '#1e2935', paddingHorizontal: 12, fontSize: 16 },
  choices: { gap: 7, paddingVertical: 2, flexWrap: 'wrap' },
  choice: { borderWidth: 1, borderColor: '#cbd4dc', backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 18 },
  choiceSelected: { borderColor: '#176b5b', backgroundColor: '#e6f3ef' },
  choiceText: { color: '#354253', fontSize: 13 },
  choiceTextSelected: { color: '#176b5b', fontWeight: '700' },
  button: { minHeight: 43, alignItems: 'center', justifyContent: 'center', backgroundColor: '#176b5b', borderRadius: 8, paddingHorizontal: 12, marginTop: 4, marginBottom: 8 },
  buttonText: { color: '#fff', fontWeight: '700' },
  secondaryButton: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#176b5b' },
  secondaryButtonText: { color: '#176b5b' },
  disabled: { opacity: 0.55 },
});
