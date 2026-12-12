/**
 * Ajuda dos campos (spec 014, F4) — texto fixo mostrado no "?" ao lado de cada entrada.
 *
 * Regras: português simples, 1 a 3 frases, até 300 caracteres. Dizer o que é e, quando o dado costuma
 * ser desconhecido, ONDE ACHAR ou um valor usual (constituição §3). Fica tudo neste arquivo para
 * facilitar a revisão com o professor. Chave: id do cálculo → id do campo.
 */

/* ── Textos que se repetem em vários cálculos ── */
const FCK = "Resistência do concreto à compressão aos 28 dias. Está no projeto ou no pedido da concreteira: C25 = 25 MPa. Em área urbana (agressividade II) a NBR 6118 pede no mínimo C25.";
const FYK = "Tensão em que o aço começa a escoar (deformar sem voltar). É o número do nome do aço: CA-50 = 500 MPa, CA-60 = 600 MPa. Vergalhão comum é CA-50.";
const COB = "Camada de concreto que protege a armadura da corrosão. Depende do ambiente (NBR 6118 Tab. 7.2): viga e pilar usam 2,5 cm em ambiente rural, 3 cm em cidade e 4 cm perto do mar.";
const BW = "Largura da seção da viga, vista de frente. Costuma acompanhar a espessura da parede: 12 a 25 cm em edifícios comuns.";
const H_VIGA = "Altura total da viga, incluindo a espessura da laje. Para um primeiro chute, use o vão dividido por 10 (vão de 6 m → 60 cm).";
const GK = "Peso que está sempre lá, por metro de viga: peso próprio, laje, revestimento e parede. Concreto armado pesa 25 kN/m³: uma viga de 25 × 60 cm pesa 3,75 kN/m. Informe sem majorar.";
const QK = "Peso que pode ou não estar lá (pessoas, móveis), por metro de viga. Vem da NBR 6120 em kN/m² (quarto e sala: 1,5) vezes a largura de laje que a viga apoia. Informe sem majorar.";

const S_APARENTE = "Potência total que o circuito alimenta, em kVA. Está na placa do transformador ou do quadro. Se você só tem kW, divida pelo fator de potência (100 kW ÷ 0,92 = 109 kVA).";
const V_LINHA = "Tensão entre duas fases, não entre fase e neutro. Está na placa do equipamento. Em baixa tensão os valores comuns são 220, 380 e 440 V.";
const ISOLACAO = "Material da capa do condutor, impresso no próprio cabo. EPR, HEPR e XLPE aguentam 90 °C e conduzem mais corrente que o PVC (70 °C) na mesma seção.";
const INSTALACAO = "Por onde o cabo passa. Muda a facilidade de perder calor: ao ar livre o cabo esfria melhor e conduz mais corrente do que enterrado.";
const TEMP_SOLO = "Temperatura do local onde o cabo fica: do ar, se for aparente, ou do solo, se for enterrado. As tabelas partem de 30 °C no ar e 20 °C no solo; acima disso o cabo conduz menos.";
const RES_SOLO = "Dificuldade do solo em levar embora o calor do cabo. Vem de ensaio do terreno; sem ele, use 2,5 K·m/W, a referência da NBR 5410. Solo seco tem valor maior, e o cabo conduz menos.";
const PROFUNDIDADE = "Distância da superfície do solo até o cabo. Está no projeto da vala. Quanto mais fundo, mais difícil dissipar o calor.";
const ESPACAMENTO = "Distância livre entre circuitos enterrados lado a lado. Circuitos encostados se aquecem uns aos outros e conduzem menos. Na dúvida, use Encostados, que é o pior caso.";
const N_CIRC = "Quantos circuitos passam juntos no mesmo eletroduto, bandeja ou vala, contando este. Quanto mais circuitos juntos, mais calor e menos corrente cada cabo suporta. Sozinho = 1.";
const L_CABO = "Comprimento do caminho que o cabo percorre, só de ida, incluindo subidas e descidas. Quanto mais longo, maior a queda de tensão.";
const K_QUEDA = "Quantos volts se perdem por ampère em cada km do cabo. Está na tabela de queda de tensão do catálogo do fabricante, para a seção e o fator de potência do circuito.";
const DV_ADM = "Quanto da tensão pode se perder no caminho. A NBR 5410 (§6.2.7) limita a 4% nos circuitos terminais. O total desde a entrada é 5%, ou 7% com transformador próprio.";
const S_CAND = "Seção do cabo que você quer conferir, em mm² (ex.: 95, 185, 240). Preencha junto com o Iz. Em branco, o relatório mostra só o que o circuito exige.";
const IZ_CAND = "Corrente máxima que o cabo candidato suporta sem superaquecer. Está no catálogo do fabricante, para a seção e o modo de instalação. Use o valor sem correção, pois o sistema já aplica os fatores.";
const FP = "Parte da energia que vira trabalho de fato, de 0 a 1. Chuveiro e aquecedor = 1; motores ficam entre 0,8 e 0,9. Está na placa do equipamento. Para instalação em geral, use 0,92.";
const SISTEMA = "Trifásico usa 3 fases (quadros e motores maiores). Monofásico ou bifásico usa 2 condutores com corrente (tomadas, chuveiros). Muda a fórmula da corrente.";
const COND_MAT = "Metal do condutor. Cobre é o usual em instalações prediais. Alumínio é mais barato e leve, mas precisa de seção maior, e aqui só vale a partir de 16 mm².";
const T_PROT = "Tempo que o disjuntor ou fusível leva para cortar o curto. Vem da curva do dispositivo no catálogo. Sem o dado, 0,5 s é um valor conservador para disjuntores comuns.";

export const AJUDA: Record<string, Record<string, string>> = {
  /* ═════════ ELÉTRICA ═════════ */
  cabo_mt: {
    S: S_APARENTE,
    V: "Tensão entre duas fases, em volts. Em média tensão os valores comuns no Brasil são 4.160, 13.800 e 34.500 V. Está na placa do transformador ou na conta da concessionária.",
    isolacao: ISOLACAO, instalacao: INSTALACAO, tempSolo: TEMP_SOLO, resSolo: RES_SOLO, profundidade: PROFUNDIDADE,
    espacamento: ESPACAMENTO, nCircuitos: N_CIRC, L: L_CABO, K: K_QUEDA,
    dVadm: "Quanto da tensão pode se perder no trecho, em %. É critério de projeto: confirme o limite com a norma ou com a concessionária. Valores menores exigem cabo mais grosso.",
    Sesc: S_CAND, Iz: IZ_CAND,
  },
  cabo_bt: {
    S: S_APARENTE, V: V_LINHA, isolacao: ISOLACAO, instalacao: INSTALACAO, tempSolo: TEMP_SOLO, resSolo: RES_SOLO,
    profundidade: PROFUNDIDADE, espacamento: ESPACAMENTO,
    nCircuitos: "Quantos circuitos passam juntos na mesma bandeja ou vala. Cada conjunto em paralelo conta como um circuito: com 6 cabos por fase e nada mais ao lado, informe 6.",
    Np: "Quantos cabos dividem a corrente de cada fase. Usa-se mais de um quando a corrente é alta demais para um cabo só. Comece com 1 e aumente se nenhum cabo atender.",
    L: L_CABO, K: K_QUEDA, dVadm: DV_ADM, Sesc: S_CAND,
    Iz: "Corrente máxima que um cabo suporta sozinho, sem superaquecer. Está no catálogo do fabricante, para a seção e o modo de instalação. Use o valor sem correção, pois o sistema já aplica os fatores.",
  },
  curto_circuito: {
    Icc: "Corrente altíssima que passa quando os fios se encostam. Quase nunca está à mão: use antes o cálculo Corrente de Curto-Circuito (Trafo + Cabo). Atenção à unidade: 10 kA = 10.000 A.",
    t: "Tempo que o disjuntor ou fusível leva para cortar o curto. Vem da curva do dispositivo no catálogo. A fórmula só vale até 5 s; quanto mais demora, mais grosso precisa ser o cabo.",
    material: "Metal do condutor e material da capa, impressos no cabo. Juntos definem quanto calor o cabo aguenta durante o curto (a constante k da NBR 5410, Tab. 30).",
    k: "Constante que resume quanto calor o cabo aguenta em um curto. Só preencha se o seu cabo não estiver na lista acima; o valor está no catálogo do fabricante.",
    Sesc: "Seção do cabo que você já escolheu, em mm², para saber se ele aguenta o curto. Em branco, o relatório mostra só a seção mínima.",
  },
  secao_cabo: {
    modo: "Escolha o dado que você tem: a corrente do circuito, em ampères, ou a potência do equipamento, em kW. Com a potência, o sistema calcula a corrente.",
    Ib: "Corrente que o circuito vai conduzir em uso normal. Está na placa do equipamento. Se você só tem a potência, troque a opção acima para Potência ativa.",
    P: "Potência que o equipamento consome, em kW. Está na placa ou na etiqueta: chuveiro de 7.500 W = 7,5 kW. Em motores, use a potência elétrica, não a do eixo.",
    sistema: SISTEMA,
    V: "Tensão do circuito. No trifásico, use a tensão entre fases (220, 380 ou 440 V). No monofásico ou bifásico, a tensão que chega ao equipamento (127 ou 220 V).",
    fp: FP, material: COND_MAT, isolacao: ISOLACAO,
    metodo: "Jeito de instalar o cabo, segundo a NBR 5410 (Tab. 33). O mais comum em casa e prédio é o B1: fios soltos dentro de eletroduto na alvenaria. O C é cabo fixado direto na parede.",
    temp: "Temperatura do local onde o cabo passa. As tabelas partem de 30 °C no ar e de 20 °C no solo (método D). Em forro ou sala de máquinas pode chegar a 40 °C ou mais.",
    resSolo: RES_SOLO, nCircuitos: N_CIRC, espacamento: ESPACAMENTO, L: L_CABO, dVadm: DV_ADM,
    Icc: "Corrente de curto-circuito no quadro de onde sai o circuito, em kA. Se não souber, calcule em Corrente de Curto-Circuito (Trafo + Cabo). Em branco, esse critério não é verificado.",
    t: T_PROT,
  },
  icc: {
    S: "Potência do transformador que alimenta a instalação, em kVA. Está na placa dele. Valores comuns: 75, 112,5, 150, 225, 300, 500, 750 e 1.000 kVA.",
    V: "Tensão entre fases na saída (secundário) do transformador, em volts. Está na placa. Os valores comuns são 220, 380 e 440 V.",
    Z: "Também chamada de tensão de curto-circuito (Vcc% ou Ucc%). Está na placa do transformador, em geral entre 3,5% e 6%. Quanto menor, maior a corrente de curto.",
    XR: "Relação entre a reatância e a resistência do transformador. Está no relatório de ensaio do fabricante. Em branco, o sistema usa 5, típico de 500 a 2.000 kVA.",
    secao: "Seção do cabo entre o transformador e o ponto onde você quer saber o curto. Preencha junto com o comprimento. Em branco, o resultado é o curto na saída do transformador.",
    material: COND_MAT,
    L: "Comprimento do cabo entre o transformador e o ponto analisado, só de ida. Quanto mais longe, menor a corrente de curto.",
    np: "Quantos cabos dividem a corrente em cada fase. Em branco, o sistema usa 1.",
  },
  disjuntor: {
    Ib: "Corrente que o circuito vai conduzir em uso normal. Está na placa do equipamento ou sai dos cálculos de motor e de cabo.",
    Iz: "Corrente máxima que o cabo suporta já descontados temperatura e agrupamento. Sai do cálculo Seção do Cabo BT. O disjuntor tem de ficar entre Ib e Iz para proteger o cabo.",
    norma: "Residencial é o disjuntor pequeno de quadro de casa (trilho DIN). Industrial é o de caixa moldada, de quadros grandes. A norma vem escrita no corpo do disjuntor.",
    curva: "Quanto o disjuntor tolera na partida sem desarmar. B: chuveiro e aquecedor. C: uso geral. D: motores e transformadores, que puxam muita corrente ao ligar.",
  },
  fator_potencia: {
    P: "Potência que a instalação consome de fato, em kW. Está na conta de luz como demanda medida, ou no medidor do quadro geral.",
    fp1: "Fator de potência medido hoje, entre 0 e 1. Vem de um analisador de energia ou da conta de luz. Abaixo de 0,92 a concessionária cobra multa por energia reativa.",
    fp2: "Fator de potência que você quer atingir. O mínimo para não pagar multa é 0,92; costuma-se mirar 0,95. Evite chegar perto de 1, para não passar do ponto.",
    V: V_LINHA,
  },
  motor: {
    unidade: "Unidade da potência que está na placa do motor. No Brasil é comum vir em cv. 1 cv = 0,7355 kW.",
    P: "Potência que o motor entrega no eixo, como está na placa. O sistema calcula quanto ele puxa da rede usando o rendimento e o fator de potência.",
    sistema: SISTEMA,
    V: "Tensão de ligação do motor, que está na placa. No trifásico, use a tensão entre fases: 220, 380 ou 440 V.",
    eta: "Quanto da energia elétrica vira força no eixo, de 0 a 1. Está na placa como η ou REND., em %: 88% = 0,88. Motores trifásicos comuns ficam entre 0,80 e 0,95.",
    fp: "Fator de potência do motor, de 0 a 1. Está na placa como cos φ ou FP. Com carga plena, costuma ficar entre 0,80 e 0,90.",
    IpIn: "Quantas vezes a corrente de partida é maior que a normal. Está na placa como Ip/In. Em partida direta fica entre 6 e 8. Em branco, o sistema usa 7.",
  },

  /* ═════════ CIVIL ═════════ */
  concreto: {
    L: "Distância entre os apoios da viga (pilares ou outras vigas). Está na planta de formas. Este cálculo considera a viga apoiada só nas duas pontas.",
    bw: BW, h: H_VIGA, cob: COB, fck: FCK, fyk: FYK, gk: GK, qk: QK,
    Mdinf: "Momento fletor de projeto, se você já o calculou em outro lugar (já majorado). Em branco, o sistema calcula a partir das cargas e do vão.",
  },
  fundacao: {
    Nk: "Peso que o pilar descarrega na sapata, sem majorar. Vem da planta de cargas do projeto estrutural. 1 tf ≈ 10 kN.",
    Mk: "Momento que tenta tombar a sapata, sem majorar e em valor positivo. Vem da planta de cargas. Se o pilar só empurra para baixo, informe 0.",
    ap: "Lado do pilar na direção em que o momento atua. Está na planta de formas.",
    bp: "Outro lado do pilar, perpendicular ao momento. Está na planta de formas.",
    sigAd: "Pressão que o solo aguenta com segurança. Vem do laudo de sondagem (SPT), assinado pelo geotécnico; não dá para chutar. 1 kgf/cm² ≈ 100 kPa.",
    fck: FCK, fyk: FYK,
    cobs: "Camada de concreto entre a armadura e o solo. Em fundações costuma-se usar de 4 a 5 cm, por causa da umidade, sobre um lastro de concreto magro.",
    hs: "Altura da sapata. Em branco, o sistema calcula a menor altura que a deixa rígida. Preencha só para conferir uma altura que você já tem.",
  },
  tubos: {
    I: "Quanto chove, em mm por hora. A NBR 10844 traz uma tabela por cidade. Para telhados de até 100 m² a norma permite usar 150 mm/h.",
    a: "Largura do telhado vista de cima, do beiral até a cumeeira (a linha mais alta). Meça na planta, e não sobre a telha inclinada.",
    hT: "Quanto a cumeeira fica acima do beiral. Entra na conta porque a chuva com vento também bate na parte inclinada. Em laje plana, informe 0.",
    b: "Comprimento do telhado ao longo da calha. É o mesmo comprimento da calha.",
    nCond: "Quantos tubos descem da calha até o chão. O sistema divide a água igualmente entre eles.",
    mat: "Material da calha e dos tubos. Define a rugosidade: quanto mais liso, mais água passa no mesmo tamanho. PVC e chapa metálica ficam na primeira opção.",
    wC: "Largura interna do fundo da calha. Com ela o sistema calcula a altura necessária. Valores comuns: 10 a 30 cm.",
    sC: "Quanto a calha desce a cada 100 m de comprimento. 0,5% = 5 mm por metro, que é o mínimo da NBR 10844.",
    sH: "Quanto desce o tubo horizontal, aquele que leva a água no piso até a rua. O mínimo da NBR 10844 é 0,5%; costuma-se usar 1%.",
  },
  rede_urbana: {
    A: "Área de terreno cuja chuva escorre até este ponto. Tire do levantamento topográfico, seguindo os divisores de água. 1 ha = 10.000 m².",
    C: "Parte da chuva que escorre em vez de entrar no solo, de 0 a 1. Telhado e asfalto: 0,7 a 0,95. Gramado: 0,1 a 0,3. Em área mista, faça a média ponderada pelas áreas.",
    i: "Quanto chove, em mm por hora, na chuva de projeto. Se não souber, calcule em Intensidade de Chuva (Curva IDF) e traga o valor para cá.",
    L: "Caminho mais longo que a água faz dentro da bacia, do ponto mais distante até a galeria. Meça na planta topográfica.",
    S: "Desnível dividido pelo comprimento, em m/m e não em %. Exemplo: desce 6 m em 300 m → 0,02. O sistema usa o mesmo valor para o terreno e para o tubo.",
    nMn: "Rugosidade interna do tubo. Concreto: 0,013. PVC: cerca de 0,010. Quanto menor, mais liso e mais água passa.",
    Dc: "Diâmetro de um tubo que você quer conferir, em mm (ex.: 400, 600, 800). Em branco, o sistema sugere o menor que atende.",
  },
  resistencia: {
    Nd: "Peso que o pilar carrega, já majorado: multiplique a carga de serviço por 1,4. Vem da planta de cargas do projeto estrutural. 1 tf ≈ 10 kN.",
    M1d: "Momento fletor no pilar, já majorado por 1,4 e em valor positivo. Vem da análise da estrutura. Se não houver, informe 0: o sistema aplica o momento mínimo da norma.",
    lc: "Altura livre do pilar, em geral a distância de piso a piso. Está no corte do projeto.",
    beta: "Corrige o comprimento conforme as pontas são presas. Use 1 para pilar travado em cima e embaixo por vigas, o caso comum. Use 2 para pilar engastado na base e solto no topo.",
    bP: "Um dos lados do pilar, perpendicular ao h. A NBR 6118 não aceita lado menor que 14 cm, e abaixo de 19 cm as cargas são aumentadas.",
    hP: "Lado do pilar na direção em que o momento atua. Em geral é o maior lado.",
    fck: FCK, fyk: FYK,
    dl: "Distância do centro da barra até a face do pilar: cobrimento + estribo + metade da barra. Em branco, o sistema usa 4 cm.",
  },
  deflexao: {
    L1: "Distância entre o apoio da esquerda e o apoio do meio.",
    q1: "Peso distribuído sobre o primeiro vão, por metro de viga: peso próprio, laje, paredes e uso. Use valores de serviço para avaliar a flecha.",
    L2: "Distância entre o apoio do meio e o apoio da direita.",
    q2: "Peso distribuído sobre o segundo vão, por metro de viga. Pode ser diferente do primeiro.",
    EI: "Quanto a viga resiste a se curvar: módulo E do material × inércia I da seção (b·h³/12 no retângulo). Viga 20 × 40 cm de C25: cerca de 25.000 kN·m² sem fissuras. Só afeta a flecha.",
  },
  idf: {
    cidade: "Cada cidade tem a sua equação de chuva. Se a sua não está na lista, escolha Personalizado e procure os valores K, a, b e c no manual de drenagem da prefeitura ou em estudos da região.",
    K: "Primeiro número da equação de chuva da sua cidade. Copie do manual de drenagem do município. Os quatro valores (K, a, b, c) têm de vir da mesma fonte.",
    a: "Expoente do período de retorno na equação de chuva da sua cidade. Costuma ficar entre 0,1 e 0,25. Copie do manual de drenagem do município.",
    b: "Valor somado à duração da chuva na equação da sua cidade, em minutos. Copie do manual de drenagem do município.",
    c: "Expoente da duração da chuva na equação da sua cidade. Costuma ficar entre 0,7 e 1,2. Copie do manual de drenagem do município.",
    T: "De quantos em quantos anos, em média, uma chuva tão forte acontece. Calha de telhado: 5. Ruas e bocas de lobo: 2 a 10. Canais e galerias grandes: 25 a 100.",
    t: "Tempo que a água leva para chegar do ponto mais distante até a obra. É o tempo de concentração tc, que sai do cálculo Rede de Drenagem Urbana. Para telhados, use 5 min.",
  },
  laje: {
    lx: "Lado menor da laje, medido entre os apoios. Está na planta de formas.",
    ly: "Lado maior da laje, medido entre os apoios. Se for mais que o dobro do menor, a laje trabalha só na direção curta.",
    bx: "Como a laje se prende nas duas bordas que ficam nas pontas do vão menor. Apoio: a laje termina ali, sobre viga ou parede. Engaste: ela continua em outra laje vizinha.",
    by: "Como a laje se prende nas duas bordas que ficam nas pontas do vão maior. Apoio: a laje termina ali, sobre viga ou parede. Engaste: ela continua em outra laje vizinha.",
    h: "Espessura da laje. Para um primeiro chute, use o vão menor dividido por 40 (4 m → 10 cm). O mínimo da NBR 6118 depende do uso: 8 cm em pisos, por exemplo.",
    grev: "Peso permanente sobre a laje, fora o dela: contrapiso, piso, forro e paredes. Contrapiso com cerâmica fica em torno de 1 kN/m². O peso próprio é somado pelo sistema.",
    q: "Peso de pessoas e móveis, por m². Vem da NBR 6120 conforme o uso: quarto e sala 1,5 kN/m²; escritório 2,5 kN/m². 1 kN/m² ≈ 100 kgf/m².",
    uso: "Para que a laje serve. Define a espessura mínima que a NBR 6118 (§13.2.4.1) exige.",
    fck: FCK, fyk: FYK,
    cob: "Camada de concreto que protege a armadura da corrosão. Para lajes a NBR 6118 (Tab. 7.2) pede 2 cm em ambiente rural, 2,5 cm em cidade e 3,5 cm perto do mar.",
  },
  flecha_ca: {
    L: "Distância entre os apoios da viga. Está na planta de formas. Este cálculo considera a viga apoiada só nas duas pontas.",
    bw: BW, h: H_VIGA, cob: COB, fck: FCK,
    As: "Área total das barras de baixo, as que foram de fato adotadas. Some as barras: φ10 = 0,79 cm², φ12,5 = 1,23, φ16 = 2,01, φ20 = 3,14. Vem do cálculo de Viga CA.",
    Asl: "Área total das barras de cima, no meio do vão. Elas reduzem a deformação com o tempo. Em branco, o sistema considera zero, que é o lado seguro.",
    gk: GK, qk: QK,
    psi2: "Parte da carga de uso que fica lá quase o tempo todo. Residência: 0,3. Comércio e escritório: 0,4. Biblioteca e garagem: 0,6. Em branco, o sistema usa 0,3.",
    t0: "Idade do concreto, em meses, quando a viga passa a receber carga (retirada do escoramento). Quanto mais cedo, mais ela deforma com o tempo. Em branco, 1 mês.",
  },
  ancoragem: {
    phi: "Diâmetro da barra, em mm. Está no projeto de armação e gravado na própria barra. Valores comerciais: 6,3; 8; 10; 12,5; 16; 20; 25.",
    fck: FCK, fyk: FYK,
    barra: "Acabamento da barra. A nervurada, com ressaltos, agarra melhor no concreto. Vergalhão CA-50 é nervurado, o caso comum.",
    aderencia: "Se o concreto envolve bem a barra. Boa: barras verticais e as de baixo da viga. Má: barras horizontais na parte de cima de peças altas, onde sobra ar e água sob a barra.",
    gancho: "Se a ponta da barra é reta ou dobrada. O gancho ajuda a prender e encurta o comprimento necessário, mas exige cobrimento lateral de pelo menos 3 diâmetros.",
    AsCalc: "Área de aço que o cálculo pediu. Se você colocou mais aço que o necessário, a ancoragem pode ser menor. Preencha junto com a efetiva, ou deixe as duas em branco.",
    AsEf: "Área de aço que foi de fato colocada. Tem de ser maior ou igual à calculada. Preencha as duas, ou deixe as duas em branco.",
    emendadas: "De todas as barras tracionadas, quantas são emendadas no mesmo trecho. Emendar todas juntas exige traspasse maior. Por isso se costuma desencontrar as emendas.",
  },
  materiais: {
    elem: "Tipo de peça. Muda as faces que precisam de forma e a quantidade típica de aço por m³.",
    c: "Comprimento da peça: o vão na viga, a altura no pilar, um dos lados na laje ou na sapata.",
    b: "Largura da peça, em cm. Na laje e na sapata é o outro lado: 4 m = 400 cm.",
    h: "Altura da viga ou da sapata, espessura da laje ou o outro lado da seção do pilar.",
    n: "Quantas peças iguais a esta existem na obra. O total já sai multiplicado.",
    taxa: "Quantos kg de aço vão em cada m³ de concreto. Se você tem o projeto, divida o peso total de aço pelo volume. Em branco, o sistema usa um valor típico do elemento.",
    a: "Quantos kg de areia para cada 1 kg de cimento. No traço 1 : 2 : 3, é o 2. Atenção: aqui o traço é em massa, e não em latas ou baldes.",
    p: "Quantos kg de brita para cada 1 kg de cimento. No traço 1 : 2 : 3, é o 3. Aqui o traço é em massa, e não em latas ou baldes.",
    ac: "Litros de água por kg de cimento. Mais água deixa o concreto mais fácil de lançar, porém mais fraco. A NBR 6118 limita a 0,60 em ambiente urbano.",
  },

  /* ═════════ MECÂNICA ═════════ */
  rpm: {
    vc: "Velocidade com que o fio da ferramenta passa pelo material. Está no catálogo da ferramenta, conforme o material da peça. Metal duro trabalha bem mais rápido que aço rápido (HSS).",
    d: "Diâmetro da fresa ou da broca. No torno, use o diâmetro da peça no ponto de corte.",
  },
  conv: { mm: "Medida em milímetros que você quer passar para polegadas. 1 polegada = 25,4 mm." },
  polia: {
    d1: "Diâmetro da polia presa no motor, a que puxa a correia. Em correia V, use o diâmetro primitivo do catálogo, e não o externo.",
    n1: "Rotação do motor. Está na placa, em rpm. Motores de 4 polos em 60 Hz giram perto de 1.750 rpm, e os de 2 polos, perto de 3.500 rpm.",
    d2: "Diâmetro da polia presa na máquina, a que é puxada. Se for maior que a do motor, a máquina gira mais devagar e com mais força.",
  },
  avanco: {
    p: "Distância entre dois filetes vizinhos da rosca. Meça com pente de rosca ou veja no nome: M10 × 1,5 tem passo de 1,5 mm.",
    e: "Quantos filetes independentes a rosca tem. Parafuso comum tem 1. Conte quantos começos de filete aparecem na ponta. Com 2 entradas, avança o dobro por volta.",
  },
  cone: {
    d1c: "Diâmetro da ponta mais larga do cone. Meça com paquímetro ou veja no desenho da peça.",
    d2c: "Diâmetro da ponta mais estreita do cone.",
    lc: "Comprimento da parte cônica medido ao longo do eixo da peça, e não sobre a face inclinada.",
  },
  tensao: {
    f: "Força que puxa ou comprime a peça ao longo do eixo, em newtons. Para converter peso: 1 kgf ≈ 9,81 N.",
    a: "Área do corte da peça, perpendicular à força. Barra redonda: π·d²/4. Barra retangular: largura × espessura. Use o trecho mais fino e desconte os furos.",
  },
  potencia: {
    t: "Esforço de giro no eixo: força × distância até o centro. Está no catálogo do motor ou redutor. 1 kgf·m ≈ 9,81 N·m.",
    n: "Rotação do eixo, em voltas por minuto. Está na placa do motor. Depois de um redutor ou polia, use a rotação de saída.",
  },
  dilatacao: {
    al: "Quanto o material cresce por grau. Informe só o número que multiplica 10⁻⁶: aço 12, inox 304 17, cobre 17, alumínio 23, concreto 10.",
    l0: "Comprimento da peça antes de esquentar ou esfriar, em mm.",
    dt: "Temperatura final menos a inicial. Use valor negativo se a peça esfriar.",
  },
  eixo: {
    mat: "Aço do eixo. Sut é a tensão de ruptura e Sy a de escoamento. São valores típicos: confira no certificado do fornecedor. O 1045 é o mais usado em eixos comuns.",
    acab: "Como a superfície do eixo foi acabada. Quanto mais lisa, melhor a resistência à fadiga, porque as trincas começam em riscos da superfície. Torneado = usinado.",
    conf: "De cada 100 eixos iguais, quantos devem durar o previsto. 99% é o usual em projeto. Quanto maior, mais grosso fica o eixo.",
    M: "Maior momento que tenta dobrar o eixo, causado por polias, engrenagens e peso. Sai do diagrama de momentos. Informe o valor positivo, no ponto mais crítico.",
    T: "Esforço de giro que o eixo transmite. Se você só tem potência e rotação: T = 9.550 × kW ÷ rpm, em N·m.",
    Kf: "Quanto um rasgo ou degrau aumenta a tensão de flexão. Sem entalhe: 1. Degrau com raio generoso: cerca de 1,7. Rasgo de chaveta: cerca de 2,2. Tabelas no Shigley.",
    Kfs: "Quanto um rasgo ou degrau aumenta a tensão de torção. Sem entalhe: 1. Degrau com raio generoso: cerca de 1,5. Rasgo de chaveta: cerca de 3,0. Tabelas no Shigley.",
    n: "Folga entre o que o eixo aguenta e o que ele recebe. Valores comuns: 1,5 com cargas bem conhecidas e 2 ou mais com dúvidas ou choques.",
  },
  parafuso: {
    rosca: "Tamanho do parafuso: M10 tem 10 mm de diâmetro. At é a área que de fato resiste à tração, menor que a do diâmetro cheio por causa da rosca.",
    classe: "Resistência do parafuso, gravada na cabeça dele. O primeiro número × 100 é a ruptura em MPa: 8.8 ≈ 800 MPa. Quanto maior, mais aperto aguenta.",
    uniao: "Reutilizável se a junta vai ser desmontada na manutenção. Permanente se nunca mais será aberta; nesse caso o aperto pode ser maior.",
    K: "Quanto do torque se perde em atrito. Depende do acabamento e da lubrificação. Parafuso zincado comum: 0,20. É a maior incerteza do cálculo: confirme com o fabricante.",
    P: "Força que tenta separar as peças, dividida pelo número de parafusos. Em branco, o sistema calcula só o aperto.",
  },
  engrenagem: {
    m: "Tamanho do dente. Duas engrenagens só encaixam se tiverem o mesmo módulo. Para descobrir em uma peça pronta: diâmetro externo ÷ (nº de dentes + 2).",
    Z1: "Número de dentes da engrenagem menor, a que vem do motor. Com ângulo de 20°, use 17 ou mais para o dente não ficar enfraquecido na base.",
    Z2: "Número de dentes da engrenagem maior, a que é movida. Z2 ÷ Z1 diz quantas vezes a rotação diminui.",
    alpha: "Inclinação do contato entre os dentes. 20° é o padrão atual. 14,5° aparece em máquinas antigas. As duas engrenagens precisam ter o mesmo ângulo.",
    n1: "Rotação da engrenagem motora, em rpm. Preencha para o sistema calcular a rotação da coroa. Não altera a geometria.",
  },
};
