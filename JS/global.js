function addOption(selectField, value, name){
	var opt = document.createElement('option');
	opt.value = value;
	opt.innerHTML = name;
	selectField.appendChild(opt);
}

/*
	Escape a text before putting it in HTML
*/
function escapeHtml(text){
	const div = document.createElement('div');
	div.textContent = text == null ? "" : String(text);
	return div.innerHTML;
}
