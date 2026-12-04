function alternarSenha(id, botao) {
  const campo = document.getElementById(id);
  campo.type = campo.type === 'password' ? 'text' : 'password';
  botao.textContent = campo.type === 'password' ? 'Mostrar' : 'Ocultar';
}

function obterRequisitosSenha(senha) {
  return {
    tamanho: senha.length >= 8,
    maiuscula: /[A-Z]/.test(senha),
    minuscula: /[a-z]/.test(senha),
    numero: /[0-9]/.test(senha),
    especial: /[^A-Za-z0-9\s]/.test(senha)
  };
}

function avaliarSenha(senha) {
  const requisitos = obterRequisitosSenha(senha);
  const totalCumprido = Object.values(requisitos).filter(Boolean).length;

  const faltando = [];
  if (!requisitos.tamanho) faltando.push('8 caracteres');
  if (!requisitos.maiuscula) faltando.push('letra maiúscula');
  if (!requisitos.minuscula) faltando.push('letra minúscula');
  if (!requisitos.numero) faltando.push('número');
  if (!requisitos.especial) faltando.push('caractere especial');

  let nivel = 'fraca';
  if (totalCumprido >= 5) {
    nivel = 'forte';
  } else if (totalCumprido >= 3) {
    nivel = 'média';
  }

  return { nivel, faltando, requisitos, totalCumprido };
}

function atualizarRequisito(id, valido) {
  const elemento = document.getElementById(id);
  if (!elemento) return;
  elemento.classList.toggle('requisito-valido', valido);
  elemento.classList.toggle('requisito-invalido', !valido);
}

function verificarForca() {
  const campoSenha = document.getElementById('ipt_senha');
  const barra = document.getElementById('forca_barra');
  const texto = document.getElementById('forca_texto');

  if (!campoSenha || !barra || !texto) return;

  const senha = campoSenha.value;
  const avaliacao = avaliarSenha(senha);

  atualizarRequisito('req_tamanho', avaliacao.requisitos.tamanho);
  atualizarRequisito('req_maiuscula', avaliacao.requisitos.maiuscula);
  atualizarRequisito('req_minuscula', avaliacao.requisitos.minuscula);
  atualizarRequisito('req_numero', avaliacao.requisitos.numero);
  atualizarRequisito('req_especial', avaliacao.requisitos.especial);

  if (!senha) {
    barra.style.width = '0';
    texto.textContent = '0 de 5 requisitos atendidos.';
    verificarConfirmacaoSenha();
    return;
  }

  barra.style.width = `${(avaliacao.totalCumprido / 5) * 100}%`;
  barra.style.background = {
    fraca: '#e53935',
    média: '#fbc02d',
    forte: '#07b875'
  }[avaliacao.nivel];

  texto.textContent = avaliacao.faltando.length
    ? `${avaliacao.totalCumprido} de 5 requisitos atendidos.`
    : 'Senha forte — todos os requisitos foram atendidos.';

  verificarConfirmacaoSenha();
}

function verificarConfirmacaoSenha() {
  const senha = document.getElementById('ipt_senha');
  const confirmacao = document.getElementById('ipt_senha_confirmacao');
  const texto = document.getElementById('confirmacao_texto');

  if (!senha || !confirmacao || !texto) return;

  const valorSenha = senha.value;
  const valorConfirmacao = confirmacao.value;

  texto.classList.remove('valido', 'invalido');

  if (!valorConfirmacao) {
    texto.textContent = '';
    return;
  }

  if (valorSenha === valorConfirmacao) {
    texto.textContent = 'As senhas coincidem.';
    texto.classList.add('valido');
  } else {
    texto.textContent = 'As senhas não coincidem.';
    texto.classList.add('invalido');
  }
}

async function enviar(rota, payload) {
  const r = await fetch('/usuarios/' + rota, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.mensagem || 'Não foi possível concluir.');
  return d;
}

async function entrar() {
  const email = document.getElementById('ipt_email').value.trim().toLowerCase();
  const senha = document.getElementById('ipt_senha').value;

  if (!email || !senha) return alert('Preencha e-mail e senha.');

  try {
    const d = await enviar('autenticar', { emailServer: email, senhaServer: senha });
    localStorage.setItem('usuarioLogado', JSON.stringify(d));
    location.href = '/dashboard/dash-home.html';
  } catch (e) {
    alert(e.message);
  }
}

async function cadastrar() {
  const nome = document.getElementById('ipt_nome').value.trim();
  const nomeUsuario = document.getElementById('ipt_nome_usuario').value.trim();
  const cnpj = document.getElementById('ipt_cnpj').value.replace(/[.\/-]/g, '').trim();
  const email = document.getElementById('ipt_email').value.trim().toLowerCase();
  const senha = document.getElementById('ipt_senha').value;
  const senhaConfirmacao = document.getElementById('ipt_senha_confirmacao').value;
  const avaliacao = avaliarSenha(senha);

  if (!nomeUsuario || !nome || !/^\d{14}$/.test(cnpj) || !email || !senha) {
    return alert('Preencha todos os campos e informe um CNPJ de 14 dígitos.');
  }

  if (avaliacao.totalCumprido < 5) {
    return alert('Sua senha precisa cumprir todos os requisitos de segurança.');
  }

  if (senha !== senhaConfirmacao) {
    return alert('As senhas não coincidem.');
  }

  try {
    await enviar('cadastrar', {
      nomeServer: nome,
      nomeUsuarioServer: nomeUsuario,
      cnpjServer: cnpj,
      emailServer: email,
      senhaServer: senha
    });
    alert('Conta criada com sucesso!');
    location.href = '/login.html';
  } catch (e) {
    alert(e.message);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const campoCnpj = document.getElementById('ipt_cnpj');
  if (campoCnpj) {
    campoCnpj.addEventListener('input', () => {
      let valor = campoCnpj.value.replace(/\D/g, '').slice(0, 14);
      valor = valor.replace(/(\d{2})(\d)/, '$1.$2');
      valor = valor.replace(/(\d{3})(\d)/, '$1.$2');
      valor = valor.replace(/(\d{3})(\d)/, '$1/$2');
      valor = valor.replace(/(\d{4})(\d)/, '$1-$2');
      campoCnpj.value = valor;
    });
  }

  const senhaCadastro = document.getElementById('requisitos_senha');
  if (senhaCadastro) {
    verificarForca();
    window.addEventListener('pageshow', verificarForca);
    // Alguns navegadores preenchem senhas automaticamente sem disparar input.
    let anterior;
    const sincronizar = () => {
      const atual = document.getElementById('ipt_senha').value + '\u0000' + document.getElementById('ipt_senha_confirmacao').value;
      if (atual !== anterior) { anterior = atual; verificarForca(); }
    };
    sincronizar();
    setInterval(sincronizar, 350);
  }
});
