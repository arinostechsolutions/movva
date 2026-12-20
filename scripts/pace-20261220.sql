-- Atualização editorial única. Preserva os relatos originais e os demais campos da edição.
with target as (
  select id from radar_events
  where title = 'Pace Run Experience' and city = 'Saquarema'
    and starts::date = date '2026-12-13' and organizer = 'Solix Eventos'
    and kind = 'Prova' and not sample
), applied as (
  insert into radar_imports(batch)
  select 'pace-saquarema-20261220-v1' where (select count(*) from target) = 1
  on conflict do nothing returning batch
), notes(topic, body, origin) as (
  values
    ('Classificação', 'O autor diz que ficou em primeiro na categoria masculina de 18 a 24 anos e depois deixou de aparecer nos resultados. Segundo ele, não recebeu uma explicação satisfatória para a desclassificação. A MOVVA não confirmou a colocação nem o motivo da exclusão.', 'Publicação no Instagram'),
    ('Pódio por categoria', 'Uma pessoa relata que o marido esperava o segundo lugar na faixa etária, foi chamado em terceiro e contestou a posição sem solução na cerimônia. Em outro comentário, um atleta questiona ter ficado em 27º enquanto alguém da mesma faixa teria subido ao pódio após chegar no mesmo minuto. Essa comparação, por si só, não comprova erro.', 'Publicação e comentários no Instagram'),
    ('Atendimento após a prova', 'O autor relata que pediu esclarecimentos várias vezes e recebeu o reembolso da inscrição. Diz que buscava o reconhecimento da colocação. Não foi possível confirmar se houve retificação do resultado.', 'Publicação no Instagram'),
    ('Número de peito', 'Uma pessoa diz que, ao retirar o kit, foi informada de que apenas o nome estava impresso errado. Depois, notou divergência também no número de peito e não encontrou seu nome na classificação. Relata que pediu uma correção e ficou sem resposta conclusiva. A causa da ausência na lista não foi confirmada.', 'Publicação e comentários no Instagram'),
    ('Largada', 'O autor estima uma hora de atraso e relata impacto no planejamento dos atletas. As estimativas de atraso variam entre os relatos.', 'Publicação no Instagram'),
    ('Hidratação', 'O autor relata ter ficado sem água durante a prova. Outro comentário aponta falta de água nos postos perto do fim dos 10 km. A MOVVA não verificou por quanto tempo ou em quais postos isso ocorreu.', 'Publicação e comentários no Instagram'),
    ('Premiação', 'Um comentário situa a entrega de troféus perto das 11h. Outro descreve espera ao sol com crianças, idosos e pessoas com deficiência. Segundo esse relato, alguns atletas precisaram voltar para suas cidades antes de receber os prêmios. Não há informação sobre entregas posteriores.', 'Publicação e comentários no Instagram'),
    ('Apoio durante a prova', 'Uma pessoa relata ter visto um atleta prestar auxílio a alguém que passou mal e questiona o atendimento no local. O relato não permite concluir se a equipe de saúde foi acionada ou se houve omissão.', 'Publicação e comentários no Instagram'),
    ('Percurso', 'Um comentário menciona uma marcação pessoal de 5,7 km na prova anunciada como 5 km. Essa leitura não equivale a uma medição oficial do trajeto.', 'Publicação e comentários no Instagram'),
    ('Crianças', 'Um comentário menciona reclamações de pais sobre a corrida infantil, sem detalhar o motivo. Não é possível associá-las à questão da monitoria.', 'Publicação e comentários no Instagram')
)
update radar_events e set info = e.info || jsonb_build_object(
  'reports', (select jsonb_agg(jsonb_build_object(
    'type', 'Negativo', 'topic', topic, 'text', body, 'origin', origin,
    'url', 'https://www.instagram.com/p/Dg5M-YhRxE2/'
  ) order by case topic when 'Classificação' then 1 when 'Pódio por categoria' then 2 when 'Hidratação' then 3 else 4 end, topic)
  from notes) || coalesce(e.info->'reports','[]'::jsonb),
  'summary', 'Participantes questionaram resultados por faixa etária e relataram atrasos na largada e na premiação, além de falta de água. Também houve elogio à experiência. A organização pediu desculpas pelos imprevistos.'
)
where e.id in (select id from target) and exists (select 1 from applied);
