(() => {
  const SUPABASE_REST_URL = 'https://groezaseypdbpgymgpvo.supabase.co/rest/v1';
  const SUPABASE_ANON_KEY =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdyb2V6YXNleXBkYnBneW1ncHZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYwNjkxNjYsImV4cCI6MjA4MTY0NTE2Nn0.5U5QeoGmZn_i9Y8POoUCkatBUAdSW-cjHRyfxpm_pyM';
  const TABLE_NAME = 'gastos_natal';
  const PEOPLE_KEY = 'natal_gastos_pessoas_v1';

  // Estado da aplicação
  let expenses = [];
  let peopleCount = loadPeopleCount();
  let isLoading = false;

  // Elementos do DOM
  const form = document.getElementById('expenseForm');
  const editIdInput = document.getElementById('editId');
  const descricaoInput = document.getElementById('descricao');
  const valorInput = document.getElementById('valor');
  const dataInput = document.getElementById('data');
  const pagoPorInput = document.getElementById('pagoPor');
  const formTitle = document.getElementById('formTitle');
  const btnSubmit = document.getElementById('btnSubmit');
  const btnCancelEdit = document.getElementById('btnCancelEdit');

  const totalGeralEl = document.getElementById('totalGeral');
  const totalItensEl = document.getElementById('totalItens');
  const maiorGastoEl = document.getElementById('maiorGasto');
  const maiorGastoDescEl = document.getElementById('maiorGastoDesc');
  const inputPessoas = document.getElementById('inputPessoas');
  const valorPorPessoaEl = document.getElementById('valorPorPessoa');
  const textoPessoasEl = document.getElementById('textoPessoas');

  const tableBody = document.getElementById('expensesTableBody');
  const emptyStateEl = document.getElementById('emptyState');
  const filterSummaryEl = document.getElementById('filterSummary');
  const syncStatusEl = document.getElementById('syncStatus');

  const searchInput = document.getElementById('searchInput');
  const sortBy = document.getElementById('sortBy');

  const btnClearAll = document.getElementById('btnClearAll');
  const btnExportPdf = document.getElementById('btnExportPdf');
  const btnExportJson = document.getElementById('btnExportJson');
  const inputImportJson = document.getElementById('inputImportJson');
  const toastEl = document.getElementById('toast');

  // Inicialização
  setDefaultDate();
  inputPessoas.value = peopleCount;
  fetchExpenses();

  // Event Listeners
  form.addEventListener('submit', handleFormSubmit);
  btnCancelEdit.addEventListener('click', resetForm);

  inputPessoas.addEventListener('input', () => {
    const val = Math.max(1, parseInt(inputPessoas.value, 10) || 1);
    peopleCount = val;
    localStorage.setItem(PEOPLE_KEY, String(peopleCount));
    renderSummary();
  });

  [searchInput, sortBy].forEach((el) => {
    el.addEventListener('input', renderTable);
    el.addEventListener('change', renderTable);
  });

  btnClearAll.addEventListener('click', handleClearAll);
  btnExportPdf.addEventListener('click', handleExportPdf);
  btnExportJson.addEventListener('click', handleExportJson);
  inputImportJson.addEventListener('change', handleImportJson);

  // Cliente REST do Supabase
  async function supabaseRequest(path, options = {}) {
    const headers = {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    const res = await fetch(`${SUPABASE_REST_URL}/${path}`, {
      ...options,
      headers,
    });

    if (!res.ok) {
      let detail = '';
      try {
        const errBody = await res.json();
        detail = errBody.message || errBody.error || JSON.stringify(errBody);
      } catch {
        detail = res.statusText;
      }
      throw new Error(`Erro Supabase (${res.status}): ${detail}`);
    }

    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  function mapFromDb(row) {
    return {
      id: row.id,
      descricao: row.descricao,
      valor: Number(row.valor),
      data: row.data,
      pagoPor: row.pago_por || '',
    };
  }

  function mapToDb(item) {
    return {
      descricao: item.descricao,
      valor: item.valor,
      data: item.data,
      local: 'Ambos',
      categoria: 'Geral',
      pago_por: item.pagoPor || '',
    };
  }

  function setSyncStatus(text, isError = false) {
    if (!syncStatusEl) return;
    syncStatusEl.textContent = text;
    syncStatusEl.style.color = isError ? '#b91c1c' : '#166534';
    syncStatusEl.style.fontWeight = '600';
  }

  async function fetchExpenses() {
    isLoading = true;
    setSyncStatus('Carregando do Supabase...');
    try {
      const data = await supabaseRequest(
        `${TABLE_NAME}?select=*&order=data.desc,created_at.desc`
      );
      expenses = (data || []).map(mapFromDb);
      setSyncStatus('☁️ Conectado ao Supabase');
      render();
    } catch (err) {
      console.error(err);
      setSyncStatus('⚠️ Erro ao conectar no Supabase (rode o supabase_setup.sql)', true);
      showToast('Erro ao carregar dados do Supabase. Verifique se a tabela foi criada.');
      render();
    } finally {
      isLoading = false;
    }
  }

  // Funções auxiliares
  function loadPeopleCount() {
    const saved = parseInt(localStorage.getItem(PEOPLE_KEY), 10);
    return saved && saved > 0 ? saved : 1;
  }

  function setDefaultDate() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dataInput.value = `${yyyy}-${mm}-${dd}`;
  }

  function formatCurrency(value) {
    return value.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  }

  function formatDateBR(isoDate) {
    if (!isoDate) return '-';
    const [y, m, d] = isoDate.split('-');
    return `${d}/${m}/${y}`;
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 3200);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // CRUD no Supabase
  async function handleFormSubmit(e) {
    e.preventDefault();
    if (isLoading) return;

    const descricao = descricaoInput.value.trim();
    const valor = parseFloat(valorInput.value);
    const data = dataInput.value;
    const pagoPor = pagoPorInput.value.trim();

    if (!descricao || isNaN(valor) || valor <= 0 || !data) {
      showToast('Preencha os campos obrigatórios corretamente.');
      return;
    }

    const editId = editIdInput.value;
    const payload = mapToDb({ descricao, valor, data, pagoPor });

    btnSubmit.disabled = true;
    const originalBtnText = btnSubmit.textContent;
    btnSubmit.textContent = 'Salvando...';

    try {
      if (editId) {
        const updated = await supabaseRequest(`${TABLE_NAME}?id=eq.${encodeURIComponent(editId)}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify(payload),
        });
        if (updated && updated[0]) {
          const idx = expenses.findIndex((item) => item.id === editId);
          if (idx !== -1) expenses[idx] = mapFromDb(updated[0]);
        }
        showToast('Gasto atualizado no Supabase!');
      } else {
        const inserted = await supabaseRequest(TABLE_NAME, {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify(payload),
        });
        if (inserted && inserted[0]) {
          expenses.unshift(mapFromDb(inserted[0]));
        }
        showToast('Gasto salvo no Supabase!');
      }

      setSyncStatus('☁️ Conectado ao Supabase');
      resetForm();
      render();
    } catch (err) {
      console.error(err);
      showToast('Erro ao salvar no Supabase.');
      setSyncStatus('⚠️ Erro ao salvar no Supabase', true);
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = editIdInput.value ? 'Salvar Alterações' : originalBtnText;
    }
  }

  function resetForm() {
    form.reset();
    editIdInput.value = '';
    setDefaultDate();
    formTitle.textContent = 'Adicionar Gasto';
    btnSubmit.textContent = '+ Adicionar Gasto';
    btnCancelEdit.classList.add('hidden');
  }

  function startEdit(id) {
    const item = expenses.find((e) => e.id === id);
    if (!item) return;

    editIdInput.value = item.id;
    descricaoInput.value = item.descricao;
    valorInput.value = item.valor;
    dataInput.value = item.data;
    pagoPorInput.value = item.pagoPor || '';

    formTitle.textContent = 'Editar Gasto';
    btnSubmit.textContent = 'Salvar Alterações';
    btnCancelEdit.classList.remove('hidden');
    descricaoInput.focus();
  }

  async function deleteExpense(id) {
    const item = expenses.find((e) => e.id === id);
    if (!item) return;
    if (!confirm(`Deseja excluir o gasto "${item.descricao}" (${formatCurrency(item.valor)})?`)) {
      return;
    }

    try {
      await supabaseRequest(`${TABLE_NAME}?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      expenses = expenses.filter((e) => e.id !== id);
      if (editIdInput.value === id) resetForm();
      render();
      showToast('Gasto excluído do Supabase.');
    } catch (err) {
      console.error(err);
      showToast('Erro ao excluir no Supabase.');
    }
  }

  async function handleClearAll() {
    if (expenses.length === 0) {
      showToast('A lista já está vazia.');
      return;
    }
    if (!confirm('Tem certeza que deseja apagar TODOS os gastos salvos no Supabase?')) {
      return;
    }

    try {
      await supabaseRequest(`${TABLE_NAME}?id=not.is.null`, {
        method: 'DELETE',
      });
      expenses = [];
      resetForm();
      render();
      showToast('Todos os gastos foram apagados.');
    } catch (err) {
      console.error(err);
      showToast('Erro ao limpar gastos no Supabase.');
    }
  }

  // Filtragem e Ordenação
  function getFilteredExpenses() {
    const query = searchInput.value.trim().toLowerCase();
    const sort = sortBy.value;

    const filtered = expenses.filter((item) => {
      return (
        !query ||
        item.descricao.toLowerCase().includes(query) ||
        (item.pagoPor && item.pagoPor.toLowerCase().includes(query))
      );
    });

    filtered.sort((a, b) => {
      if (sort === 'date-desc') return b.data.localeCompare(a.data);
      if (sort === 'date-asc') return a.data.localeCompare(b.data);
      if (sort === 'value-desc') return b.valor - a.valor;
      if (sort === 'value-asc') return a.valor - b.valor;
      return 0;
    });

    return filtered;
  }

  // Renderização
  function render() {
    renderSummary();
    renderTable();
  }

  function renderSummary() {
    const total = expenses.reduce((sum, e) => sum + e.valor, 0);

    totalGeralEl.textContent = formatCurrency(total);
    totalItensEl.textContent =
      expenses.length === 1 ? '1 lançamento' : `${expenses.length} lançamentos`;

    if (expenses.length > 0) {
      const top = expenses.reduce((max, e) => (e.valor > max.valor ? e : max), expenses[0]);
      maiorGastoEl.textContent = formatCurrency(top.valor);
      maiorGastoDescEl.textContent = top.descricao;
    } else {
      maiorGastoEl.textContent = formatCurrency(0);
      maiorGastoDescEl.textContent = '-';
    }

    const perPerson = total / Math.max(1, peopleCount);
    valorPorPessoaEl.textContent = formatCurrency(perPerson);
    textoPessoasEl.textContent =
      peopleCount === 1 ? 'Para 1 pessoa' : `Dividido por ${peopleCount} pessoas`;
  }

  function renderTable() {
    const list = getFilteredExpenses();
    const filteredTotal = list.reduce((sum, e) => sum + e.valor, 0);

    if (list.length === expenses.length) {
      filterSummaryEl.textContent = `Exibindo todos os ${list.length} lançamentos`;
    } else {
      filterSummaryEl.textContent = `Exibindo ${list.length} de ${expenses.length} lançamentos • Subtotal: ${formatCurrency(filteredTotal)}`;
    }

    if (list.length === 0) {
      tableBody.innerHTML = '';
      emptyStateEl.classList.remove('hidden');
      return;
    }

    emptyStateEl.classList.add('hidden');

    tableBody.innerHTML = list
      .map((item) => {
        return `
          <tr>
            <td>${formatDateBR(item.data)}</td>
            <td><strong>${escapeHtml(item.descricao)}</strong></td>
            <td>${item.pagoPor ? escapeHtml(item.pagoPor) : '-'}</td>
            <td class="text-right value-cell">${formatCurrency(item.valor)}</td>
            <td class="text-center no-print">
              <button class="btn-icon" data-action="edit" data-id="${item.id}" title="Editar">✏️</button>
              <button class="btn-icon" data-action="delete" data-id="${item.id}" title="Excluir">🗑️</button>
            </td>
          </tr>
        `;
      })
      .join('');

    tableBody.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { action, id } = btn.dataset;
        if (action === 'edit') startEdit(id);
        if (action === 'delete') deleteExpense(id);
      });
    });
  }

  // Exportação para PDF
  function handleExportPdf() {
    const list = getFilteredExpenses();
    if (list.length === 0) {
      showToast('Adicione pelo menos um gasto antes de gerar o PDF.');
      return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
      window.print();
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const total = list.reduce((sum, e) => sum + e.valor, 0);
    const perPerson = total / Math.max(1, peopleCount);

    doc.setFillColor(20, 83, 45);
    doc.rect(0, 0, 210, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Relatorio de Gastos de Natal', 14, 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('Paraipaba & Paracuru', 14, 20);

    const nowStr = new Date().toLocaleDateString('pt-BR');
    doc.setFontSize(9);
    doc.text(`Gerado em: ${nowStr}`, 196, 20, { align: 'right' });

    doc.setTextColor(31, 41, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Resumo Financeiro', 14, 38);

    const summaryRows = [
      ['Total Geral', formatCurrency(total)],
      ['Quantidade de Gastos', String(list.length)],
    ];

    if (peopleCount > 1) {
      summaryRows.push([`Divisao (${peopleCount} pessoas)`, `${formatCurrency(perPerson)} / pessoa`]);
    }

    doc.autoTable({
      startY: 42,
      head: [['Descricao', 'Valor']],
      body: summaryRows,
      theme: 'grid',
      headStyles: { fillColor: [22, 101, 52], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 3 },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
      margin: { left: 14, right: 14 },
    });

    const afterSummaryY = doc.lastAutoTable.finalY + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`Detalhamento dos Gastos (${list.length} itens)`, 14, afterSummaryY);

    const tableRows = list.map((item) => [
      formatDateBR(item.data),
      item.descricao,
      item.pagoPor || '-',
      formatCurrency(item.valor),
    ]);

    doc.autoTable({
      startY: afterSummaryY + 4,
      head: [['Data', 'Descricao', 'Pago por', 'Valor']],
      body: tableRows,
      theme: 'striped',
      headStyles: { fillColor: [185, 28, 28], textColor: 255 },
      styles: { fontSize: 9, cellPadding: 2.8 },
      columnStyles: {
        0: { cellWidth: 24 },
        3: { halign: 'right', fontStyle: 'bold', cellWidth: 32 },
      },
      margin: { left: 14, right: 14 },
    });

    const filename = `gastos-natal-paraipaba-paracuru-${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.save(filename);
    showToast('PDF salvo com sucesso!');
  }

  // Backup JSON
  function handleExportJson() {
    if (expenses.length === 0) {
      showToast('Não há gastos para exportar.');
      return;
    }
    const blob = new Blob([JSON.stringify(expenses, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-gastos-natal-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON baixado!');
  }

  function handleImportJson(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!Array.isArray(imported)) throw new Error('Formato inválido');
        const valid = imported.filter(
          (item) => item && typeof item.descricao === 'string' && typeof item.valor === 'number'
        );
        if (valid.length === 0) throw new Error('Nenhum gasto válido encontrado');

        const rows = valid.map((item) =>
          mapToDb({
            descricao: item.descricao,
            valor: item.valor,
            data: item.data || new Date().toISOString().slice(0, 10),
            pagoPor: item.pagoPor || '',
          })
        );

        await supabaseRequest(TABLE_NAME, {
          method: 'POST',
          body: JSON.stringify(rows),
        });

        await fetchExpenses();
        showToast(`${rows.length} gastos importados para o Supabase!`);
      } catch (err) {
        console.error(err);
        showToast('Erro ao importar arquivo JSON para o Supabase.');
      } finally {
        inputImportJson.value = '';
      }
    };
    reader.readAsText(file);
  }
})();
