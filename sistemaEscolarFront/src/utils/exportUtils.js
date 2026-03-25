import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

export const isInvalid = (valor) => {
  if (valor === null || valor === undefined) return true
  if (typeof valor === 'number') return Number.isNaN(valor)
  const s = String(valor).trim()
  if (!s) return true
  const lower = s.toLowerCase()
  return lower === 'nan' || lower === 'undefined' || lower === 'null' || lower === 'invalid date'
}

export const safeValue = (valor) => {
  return isInvalid(valor) ? 'Não informado' : String(valor).trim()
}

export const formatData = (valor) => {
  if (isInvalid(valor)) return 'Não informado'
  const s = String(valor).trim()

  // Format ISO (YYYY-MM-DD)
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`

  // Other formats via Date object
  try {
    const d = new Date(s)
    if (isNaN(d.getTime())) return 'Não informado'
    return d.toLocaleDateString('pt-BR')
  } catch {
    return 'Não informado'
  }
}

export const buildCsv = (pessoa, curso, turma, items = []) => {
  const sep = ','
  const head = ['Nome','Curso','Matrícula','Tipo','Data','Descrição','Autor']
  const linhas = [head.join(sep)]
  
  const nome = safeValue(pessoa?.name)
  const cursoNome = safeValue(curso?.course || curso)
  const mat = safeValue(pessoa?.matricula)
  
  items.forEach(o => {
    const cols = [
      nome,
      cursoNome,
      mat,
      safeValue(o.tipo || o.type || 'Outro'),
      formatData(o.data || o.date),
      String(o.descricao || o.description || '').replace(/\r?\n|\r/g, ' ').replace(/"/g, '""'),
      safeValue(o.user_name || o.autor)
    ]
    const escaped = cols.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
    linhas.push(escaped.join(sep))
  })
  return linhas.join('\n')
}

export const exportOcorrenciasPDF = async (pessoa, curso, turma, itens) => {
  const titulo = 'Histórico de Ocorrências'
  const aluno = `${safeValue(pessoa?.name)} - Matrícula: ${safeValue(pessoa?.matricula)} - ${safeValue(curso?.nome || curso)} - ${safeValue(turma?.nome || turma)}`

  // Build a printable container
  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-10000px'
  container.style.top = '0'
  container.style.width = '1000px'
  container.style.background = '#fff'
  container.innerHTML = `
    <div style="font-family: Arial, Helvetica, sans-serif; padding: 16px; color: #222;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <div>
          <div style="font-size:18px; font-weight:700;">${titulo}</div>
          <div style="color:#555;">${aluno}</div>
        </div>
        <div style="font-size:12px; color:#666;">Gerado em ${new Date().toLocaleString('pt-BR')}</div>
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead>
          <tr>
            <th style="border:1px solid #ddd; padding:8px; text-align:left; background:#f5f5f5">Tipo</th>
            <th style="border:1px solid #ddd; padding:8px; text-align:left; background:#f5f5f5">Data</th>
            <th style="border:1px solid #ddd; padding:8px; text-align:left; background:#f5f5f5">Autor</th>
            <th style="border:1px solid #ddd; padding:8px; text-align:left; background:#f5f5f5">Descrição</th>
          </tr>
        </thead>
        <tbody>
          ${itens.length ? itens.map(o => `
            <tr>
              <td style="border:1px solid #ddd; padding:8px; vertical-align:top">${safeValue(o.tipo || o.type || 'Outro')}</td>
              <td style="border:1px solid #ddd; padding:8px; vertical-align:top">${formatData(o.data || o.date)}</td>
              <td style="border:1px solid #ddd; padding:8px; vertical-align:top">${safeValue(o.user_name || o.autor)}</td>
              <td style="border:1px solid #ddd; padding:8px; vertical-align:top">${String(o.descricao || o.description || '').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</td>
            </tr>
          `).join('') : '<tr><td colspan="4" style="border:1px solid #ddd; padding:16px; text-align:center">Sem ocorrências</td></tr>'}
        </tbody>
      </table>
    </div>
  `
  document.body.appendChild(container)

  try {
    const canvas = await html2canvas(container, { scale: 2, useCORS: true })
    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF('p', 'mm', 'a4')
    const pdfWidth = pdf.internal.pageSize.getWidth()
    const pdfHeight = pdf.internal.pageSize.getHeight()
    const imgProps = pdf.getImageProperties(imgData)
    const imgWidth = pdfWidth
    const imgHeight = (imgProps.height * imgWidth) / imgProps.width
    let position = 0

    if (imgHeight <= pdfHeight) {
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight)
    } else {
      let remainingHeight = imgHeight
      while (remainingHeight > 0) {
        pdf.addImage(imgData, 'PNG', 0, position * -1, imgWidth, imgHeight)
        remainingHeight -= pdfHeight
        position += pdfHeight
        if (remainingHeight > 0) pdf.addPage()
      }
    }

    const fileSafeName = aluno.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '')
    pdf.save(`${fileSafeName}_ocorrencias.pdf`)
  } catch (e) {
    console.error('Erro ao gerar PDF', e)
    throw e
  } finally {
    try { document.body.removeChild(container) } catch {}
  }
}

export const exportAniversariantesPDF = async (aniversariantes) => {
  const titulo = `Aniversariantes do Mês de `

  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-10000px'
  container.style.top = '0'
  container.style.width = '800px'
  container.style.background = '#fff'
  container.innerHTML = `
    <div style="
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      padding: 30px;
      color: #333;
      background:
        radial-gradient(circle at 10% 10%, #ff6b6b 4px, transparent 5px),
        radial-gradient(circle at 20% 30%, #ffd93d 4px, transparent 5px),
        radial-gradient(circle at 80% 20%, #6bcBef 4px, transparent 5px),
        radial-gradient(circle at 70% 80%, #9d4edd 4px, transparent 5px),
        radial-gradient(circle at 40% 70%, #ff9f1c 4px, transparent 5px),
        radial-gradient(circle at 90% 60%, #2ec4b6 4px, transparent 5px),
        #fff;
      background-size:120px 120px;
      border-radius:14px;
      position:relative;
    ">

      <!-- balões -->
      <div style="position:absolute; top:10px; left:20px; font-size:40px;">🎈</div>
      <div style="position:absolute; top:10px; right:20px; font-size:40px;">🎈</div>
      <div style="position:absolute; bottom:10px; left:40px; font-size:40px;">🎈</div>
      <div style="position:absolute; bottom:10px; right:40px; font-size:40px;">🎈</div>

      <div style="text-align:center; margin-bottom:30px;">
        <h1 style="font-size:30px; color:#C1272C; margin-bottom:6px; letter-spacing:1px;">
          🎂 ${titulo}  
          <span style="text-transform: uppercase;">${new Date().toLocaleDateString('pt-BR', { month: 'long' })} </span>🎂
        </h1>
        <p style="color:#777; font-size:14px;">
          Gerado em ${new Date().toLocaleString('pt-BR')}
        </p>
      </div>

      <table style="width:100%; border-collapse:separate; border-spacing:0; font-size:18px; overflow:hidden; border-radius:12px; box-shadow:0 4px 10px rgba(0,0,0,0.08); background:white;">
          
        <thead>
          <tr style="background:#FFA500; color:white;">
            <th style="padding:16px; text-align:center; width: 25%;">Dia</th>
            <th style="padding:16px; text-align:left; width: 70%;">Nome</th>
          </tr>
        </thead>

        <tbody>
          ${aniversariantes.length ? aniversariantes.map((a,i) => `
            <tr style="background:${i % 2 === 0 ? '#f7f2b4' : '#E3F2FD'};">
              
              <td style="padding:16px; text-align:center; font-size:26px; font-weight:bold; color:#C1272C; border-bottom:1px solid #eee;">
                ${new Date(a.birthDate).getUTCDate()}
              </td>   

              <td style="padding:16px; font-size:22px; text-align:left; text-transform: uppercase; font-weight:600; border-bottom:1px solid #eee;">
                🎉 ${a.name}
              </td>

            </tr>
          `).join('') : `
            <tr>
              <td colspan="3" style="padding:28px; text-align:center; font-size:18px; color:#777;">
                Nenhum aniversariante encontrado
              </td>
            </tr>
          `}
        </tbody>

      </table>

    </div>

  `
  document.body.appendChild(container)

  try {
    const canvas = await html2canvas(container, { scale: 2 })
    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF('p', 'mm', 'a4')
    const imgProps = pdf.getImageProperties(imgData)
    const pdfWidth = pdf.internal.pageSize.getWidth()
    const imgHeight = (imgProps.height * pdfWidth) / imgProps.width

    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, imgHeight)
    pdf.save(`aniversariantes_${new Date().getMonth() + 1}.pdf`)
  } finally {
    try { document.body.removeChild(container) } catch {}
  }
}
