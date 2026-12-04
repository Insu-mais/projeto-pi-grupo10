function calcular(){
 const hectares=Number(document.getElementById('ipt_hectares').value),canas=Number(document.getElementById('ipt_qtd_canas').value),insumo=document.getElementById('insumo_escolhido').value;
 const campoReceita=document.getElementById('lucro_sem_insumo'),campoResultado=document.getElementById('lucro_com_insumo'),campoVariacao=document.getElementById('ganho_porcentual');
 if(!Number.isFinite(hectares)||!Number.isFinite(canas)||hectares<=0||canas<=0||canas%1!==0||!insumo){campoReceita.textContent=campoResultado.textContent=campoVariacao.textContent='—';return alert('Preencha os campos com valores válidos.');}
 const receitaSem=hectares*canas*1.2/1000*107;let proporcao=canas/60000,ganho=0;
 if(insumo==='nitrogenio')ganho=Math.min(.3*proporcao,.5);else if(insumo==='fosfato')ganho=.35;else if(insumo==='potassio')ganho=.3/Math.max(.5,proporcao);
 const custo=hectares*(canas/60000)*2000,resultadoCom=receitaSem*(1+ganho)-custo,variacao=(resultadoCom-receitaSem)/receitaSem*100;
 const moeda=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});campoReceita.textContent=moeda(receitaSem);campoResultado.textContent=moeda(resultadoCom);campoVariacao.textContent=variacao.toFixed(2).replace('.',',')+'%';
}
