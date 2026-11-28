import SearchableSelect from "./SearchableSelect.jsx";

export default function AccountPicker({ accounts, emptyOption, ...props }) {
  const options = [...accounts].sort((a, b) => a.name.localeCompare(b.name) || (a.email ?? "").localeCompare(b.email ?? ""))
    .map((account) => ({ value: String(account.id), label: account.name,
      description: account.email || account.phone, searchText: account.phone ?? "" }));
  if (emptyOption) options.unshift({ value: "", label: emptyOption });
  return <SearchableSelect options={options} placeholder="Select or type a name / email"
    emptyMessage="No matching accounts. Try another name or email." {...props} />;
}
