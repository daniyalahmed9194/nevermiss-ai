async function processInboundMessage(client, nicheWrapper, lead, conversationHistory, messageBody) {
  const requiredFields = nicheWrapper?.required_fields || [];
  const escalationKeywords = nicheWrapper?.escalation_keywords || [];

  const lowerBody = messageBody.toLowerCase();
  const isEscalation = escalationKeywords.some((kw) => lowerBody.includes(kw.toLowerCase()));

  if (isEscalation) {
    const reply = `This sounds urgent — I'm flagging this for ${client.business_name}'s team right now. Someone will call you back within minutes.`;
    return { reply, extractedFields: null, allFieldsCollected: false, isEscalation: true };
  }

  const aiResponse = await generateAIResponse(client, nicheWrapper, lead, conversationHistory, messageBody);

  let allFieldsCollected = false;
  if (aiResponse.extractedFields) {
    const currentFields = lead.extracted_fields || {};
    const merged = { ...currentFields, ...aiResponse.extractedFields };
    allFieldsCollected = checkRequiredFields(merged, requiredFields);
    return { reply: aiResponse.reply, extractedFields: aiResponse.extractedFields, allFieldsCollected, isEscalation: false };
  }

  return { reply: aiResponse.reply, extractedFields: null, allFieldsCollected: false, isEscalation: false };
}

async function generateAIResponse(client, nicheWrapper, lead, conversationHistory, latestMessage) {
  if (process.env.CLAUDE_API_KEY) {
    return await callClaudeAPI(client, nicheWrapper, lead, conversationHistory, latestMessage);
  }
  return mockAIResponse(client, nicheWrapper, lead, conversationHistory, latestMessage);
}

function mockAIResponse(client, nicheWrapper, lead, conversationHistory, latestMessage) {
  const lower = latestMessage.toLowerCase();
  const niche = client.niche;
  const currentFields = lead.extracted_fields || {};
  const requiredFields = nicheWrapper?.required_fields || [];
  const extracted = {};

  if (niche === 'hvac') {
    if (lower.includes('cool') || lower.includes('ac') || lower.includes('air condition')) {
      extracted.problem_type = 'AC not cooling';
    } else if (lower.includes('heat') || lower.includes('furnace') || lower.includes('warm')) {
      extracted.problem_type = 'Heating issue';
    } else if (lower.includes('leak') || lower.includes('water')) {
      extracted.problem_type = 'Leak/water issue';
    } else if (lower.includes('install') || lower.includes('new unit') || lower.includes('replace')) {
      extracted.problem_type = 'New installation';
    }

    if (lower.includes('today') || lower.includes('asap') || lower.includes('urgent') || lower.includes('emergency')) {
      extracted.urgency = 'same-day';
    } else if (lower.includes('this week') || lower.includes('soon')) {
      extracted.urgency = 'this week';
    } else if (lower.includes('flexible') || lower.includes('whenever') || lower.includes('no rush')) {
      extracted.urgency = 'flexible';
    }

    const addressMatch = latestMessage.match(/\d+\s+[\w\s]+(?:st|street|ave|avenue|rd|road|dr|drive|ln|lane|blvd|ct|court)/i);
    if (addressMatch) {
      extracted.service_address = addressMatch[0];
    }
  }

  if (niche === 'law_firm') {
    if (lower.includes('divorce') || lower.includes('custody') || lower.includes('family')) {
      extracted.case_type = 'Family law';
    } else if (lower.includes('injury') || lower.includes('accident') || lower.includes('hurt')) {
      extracted.case_type = 'Personal injury';
    } else if (lower.includes('criminal') || lower.includes('arrested') || lower.includes('charge')) {
      extracted.case_type = 'Criminal defense';
    } else if (lower.includes('business') || lower.includes('contract') || lower.includes('sue')) {
      extracted.case_type = 'Business/civil';
    }

    if (lower.includes('today') || lower.includes('asap') || lower.includes('urgent') || lower.includes('court date')) {
      extracted.urgency = 'urgent';
    }

    const timeMatch = latestMessage.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?|morning|afternoon|evening)/i);
    if (timeMatch) {
      extracted.callback_time = timeMatch[0];
    }
  }

  const merged = { ...currentFields, ...extracted };
  const missingFields = requiredFields.filter((f) => !merged[f]);

  let reply;
  if (missingFields.length === 0 && requiredFields.length > 0) {
    reply = `Got it, I think I have everything I need. Let me get this over to the ${client.business_name} team. What times work best for you — morning, afternoon, or evening?`;
  } else if (missingFields.length === 1) {
    reply = buildFollowUp(missingFields[0], niche);
  } else if (Object.keys(extracted).length > 0) {
    reply = `Thanks for that info! ${buildFollowUp(missingFields[0], niche)}`;
  } else if (conversationHistory.length <= 2) {
    reply = `Thanks for reaching out! So I can help you better — ${buildFollowUp(missingFields[0], niche)}`;
  } else {
    reply = `I appreciate the details. ${buildFollowUp(missingFields[0], niche)}`;
  }

  return { reply, extractedFields: Object.keys(extracted).length > 0 ? extracted : null };
}

function buildFollowUp(fieldName, niche) {
  const questions = {
    hvac: {
      problem_type: "could you describe what's going on with your system? Is it not cooling, not heating, making a noise, or something else?",
      urgency: 'is this something you need looked at today, or is sometime this week okay?',
      service_address: "what's the address where the service would be?",
      unit_age: 'do you happen to know roughly how old your unit is?',
    },
    law_firm: {
      case_type: 'could you give me a brief idea of what kind of legal matter this is about?',
      urgency: 'is there any upcoming deadline or court date we should know about?',
      callback_time: "what's the best time for an attorney to call you back?",
    },
    dental: {
      patient_type: 'are you a new patient or have you been here before?',
      reason: 'what brings you in — is it pain, a cleaning, or something cosmetic?',
      insurance: 'do you have dental insurance?',
      preferred_time: 'what day and time works best for you?',
    },
    med_spa: {
      service_interest: "what service are you interested in — injectables, laser, facial, or something else?",
      patient_type: 'is this your first time with us, or are you a returning client?',
      preferred_time: 'what day and time works best for you?',
    },
  };

  const nicheQuestions = questions[niche] || questions.hvac;
  return nicheQuestions[fieldName] || 'could you tell me a bit more about what you need?';
}

async function callClaudeAPI(client, nicheWrapper, lead, conversationHistory, latestMessage) {
  console.log('[AI] Claude API key found but integration not yet implemented — falling back to mock');
  return mockAIResponse(client, nicheWrapper, lead, conversationHistory, latestMessage);
}

function checkRequiredFields(extractedFields, requiredFields) {
  if (!requiredFields || requiredFields.length === 0) return false;
  return requiredFields.every((field) => extractedFields[field]);
}

module.exports = { processInboundMessage };
