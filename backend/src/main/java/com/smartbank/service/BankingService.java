package com.smartbank.service;

import com.smartbank.database.DatabaseConnection;
import com.smartbank.model.AccountSnapshot;
import com.smartbank.model.AccountType;
import com.smartbank.rewards.RewardService;
import com.smartbank.transaction.AccountBalancePolicy;
import com.smartbank.transaction.MoneyValidator;
import com.smartbank.transaction.TransactionReferenceGenerator;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.*;
import java.time.LocalDate;
import java.util.*;

/** Banking rules and JDBC transactions. Controllers only call these methods. */
public final class BankingService {
    private final DatabaseConnection database;
    private final RewardService rewards;
    private final MoneyValidator moneyValidator;
    private final AccountBalancePolicy balancePolicy;
    private final TransactionReferenceGenerator referenceGenerator;

    public BankingService(DatabaseConnection database) {
        this(database, new RewardService(), new MoneyValidator(), new AccountBalancePolicy(), new TransactionReferenceGenerator());
    }

    public BankingService(DatabaseConnection database, RewardService rewards, MoneyValidator moneyValidator,
                          AccountBalancePolicy balancePolicy, TransactionReferenceGenerator referenceGenerator) {
        this.database = database;
        this.rewards = rewards;
        this.moneyValidator = moneyValidator;
        this.balancePolicy = balancePolicy;
        this.referenceGenerator = referenceGenerator;
    }

    public List<Map<String, Object>> accounts(long customerId) throws SQLException {
        return rows("SELECT id,account_number,account_type,balance,status,created_at FROM accounts WHERE customer_id=? ORDER BY created_at DESC", customerId);
    }
    public Map<String, Object> dashboard(long customerId) throws SQLException {
        List<Map<String,Object>> accounts = accounts(customerId);
        BigDecimal total = accounts.stream().map(a -> (BigDecimal)a.get("balance")).reduce(BigDecimal.ZERO, BigDecimal::add);
        long points = scalarLong("SELECT available_points FROM rewards_wallet WHERE customer_id=?", customerId);
        List<Map<String,Object>> recent = rows("SELECT transaction_reference,transaction_type,amount,status,description,occurred_at FROM transactions WHERE source_account_id IN (SELECT id FROM accounts WHERE customer_id=?) OR destination_account_id IN (SELECT id FROM accounts WHERE customer_id=?) ORDER BY occurred_at DESC LIMIT 8", customerId, customerId);
        return Map.of("totalBalance", total, "accountCount", accounts.size(), "rewardPoints", points, "accounts", accounts, "recentTransactions", recent);
    }
    public Map<String,Object> createAccount(long customerId, String type) throws SQLException {
        if (!Set.of("SAVINGS", "CURRENT").contains(type)) throw new IllegalArgumentException("Choose SAVINGS or CURRENT.");
        String number = "SB" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
        try (Connection c = database.dataSource().getConnection(); PreparedStatement s = c.prepareStatement("INSERT INTO accounts(account_number,customer_id,account_type,status,balance) VALUES (?,?,?,'ACTIVE',0.00)", Statement.RETURN_GENERATED_KEYS)) {
            s.setString(1, number); s.setLong(2, customerId); s.setString(3, type); s.executeUpdate(); try(ResultSet k=s.getGeneratedKeys()){k.next(); return Map.of("id",k.getLong(1),"accountNumber",number,"accountType",type,"balance",BigDecimal.ZERO,"status","ACTIVE");}
        }
    }
    public Map<String,Object> deposit(long customerId, long accountId, BigDecimal amount, String description) throws SQLException { return singleAccountMoney(customerId, accountId, amount, description, "DEPOSIT", true); }
    public Map<String,Object> withdraw(long customerId, long accountId, BigDecimal amount, String description) throws SQLException { return singleAccountMoney(customerId, accountId, amount, description, "WITHDRAWAL", false); }
    private Map<String,Object> singleAccountMoney(long customerId,long accountId,BigDecimal amount,String description,String type,boolean credit) throws SQLException {
        moneyValidator.requirePositive(amount); try(Connection c=database.dataSource().getConnection()) { c.setAutoCommit(false); try {
            AccountSnapshot a = lockedAccount(c,accountId); owned(a,customerId); BigDecimal newBalance = credit ? a.balance().add(amount) : a.balance().subtract(amount);
            if(!credit && !balancePolicy.canDebit(a.accountType(), a.balance(), amount)) throw new IllegalArgumentException("Insufficient balance after maintaining minimum balance.");
            updateBalance(c,accountId,newBalance); String ref=referenceGenerator.nextReference(); long tx=transaction(c,type,credit?null:accountId,credit?accountId:null,amount,description,null,null,ref);
            entry(c,tx,accountId,credit?"CREDIT":"DEBIT",amount,newBalance); c.commit(); return Map.of("reference",ref,"transactionId",tx,"balance",newBalance,"message",type+" completed");
        } catch(Exception e){c.rollback(); if(e instanceof SQLException x)throw x; throw e;} }
    }
    public Map<String,Object> transfer(long customerId,long from,long to,BigDecimal amount,String description) throws SQLException {
        if(from==to) throw new IllegalArgumentException("Choose two different accounts."); moneyValidator.requirePositive(amount); try(Connection c=database.dataSource().getConnection()){c.setAutoCommit(false);try{
            AccountSnapshot first=lockedAccount(c,Math.min(from,to)), second=lockedAccount(c,Math.max(from,to)); AccountSnapshot sender=from==first.id()?first:second, receiver=to==first.id()?first:second; owned(sender,customerId);
            BigDecimal senderNew=sender.balance().subtract(amount); if(!balancePolicy.canDebit(sender.accountType(), sender.balance(), amount))throw new IllegalArgumentException("Transfer would violate the minimum balance.");
            BigDecimal receiverNew=receiver.balance().add(amount); updateBalance(c,from,senderNew); updateBalance(c,to,receiverNew);
            String ref=referenceGenerator.nextReference(); long tx=transaction(c,"TRANSFER",from,to,amount,description,null,null,ref); entry(c,tx,from,"DEBIT",amount,senderNew); entry(c,tx,to,"CREDIT",amount,receiverNew); c.commit(); return Map.of("reference",ref,"message","Transfer completed", "balance",senderNew);
        }catch(Exception e){c.rollback();if(e instanceof SQLException x)throw x;throw e;}} }
    public Map<String,Object> purchase(long customerId,long accountId,BigDecimal amount,String merchant,String category) throws SQLException {
        moneyValidator.requirePositive(amount); if(merchant==null||merchant.isBlank())throw new IllegalArgumentException("Merchant is required.");
        Map<String,Object> result=singleAccountMoney(customerId,accountId,amount,merchant,"PURCHASE",false); // records debit first
        try(Connection c=database.dataSource().getConnection()){c.setAutoCommit(false);try{
            long points=rewards.pointsFor(category, amount, rate(c,category)); if(points>0){try(PreparedStatement w=c.prepareStatement("SELECT id,available_points,total_earned FROM rewards_wallet WHERE customer_id=? FOR UPDATE")){w.setLong(1,customerId);try(ResultSet r=w.executeQuery()){r.next();long id=r.getLong(1), balance=r.getLong(2)+points;try(PreparedStatement u=c.prepareStatement("UPDATE rewards_wallet SET available_points=?,total_earned=total_earned+? WHERE id=?")){u.setLong(1,balance);u.setLong(2,points);u.setLong(3,id);u.executeUpdate();}try(PreparedStatement h=c.prepareStatement("INSERT INTO reward_history(wallet_id,event_type,points,balance_after,description) VALUES (?,'EARNED',?,?,?)")){h.setLong(1,id);h.setLong(2,points);h.setLong(3,balance);h.setString(4,"Purchase reward: "+merchant);h.executeUpdate();}}}}c.commit();return Map.of("message","Purchase completed","pointsEarned",points);
        }catch(Exception e){c.rollback();if(e instanceof SQLException x)throw x;throw e;}}
    }
    public List<Map<String,Object>> transactions(long customerId) throws SQLException { return rows("SELECT transaction_reference,transaction_type,amount,status,description,merchant_name,spending_category,occurred_at FROM transactions WHERE source_account_id IN (SELECT id FROM accounts WHERE customer_id=?) OR destination_account_id IN (SELECT id FROM accounts WHERE customer_id=?) ORDER BY occurred_at DESC LIMIT 100",customerId,customerId); }
    public Map<String,Object> rewards(long customerId)throws SQLException{return Map.of("availablePoints",scalarLong("SELECT available_points FROM rewards_wallet WHERE customer_id=?",customerId),"history",rows("SELECT event_type,points,balance_after,description,created_at FROM reward_history WHERE wallet_id=(SELECT id FROM rewards_wallet WHERE customer_id=?) ORDER BY created_at DESC",customerId));}
    private AccountSnapshot lockedAccount(Connection c,long id)throws SQLException{try(PreparedStatement s=c.prepareStatement("SELECT id,customer_id,account_type,balance,status FROM accounts WHERE id=? FOR UPDATE")){s.setLong(1,id);try(ResultSet r=s.executeQuery()){if(!r.next())throw new IllegalArgumentException("Account not found.");if(!"ACTIVE".equals(r.getString("status")))throw new IllegalArgumentException("Account is not active.");return new AccountSnapshot(r.getLong("id"),r.getLong("customer_id"),AccountType.valueOf(r.getString("account_type")),r.getBigDecimal("balance"));}}}
    private void updateBalance(Connection c,long id,BigDecimal b)throws SQLException{try(PreparedStatement s=c.prepareStatement("UPDATE accounts SET balance=?,version=version+1 WHERE id=?")){s.setBigDecimal(1,b);s.setLong(2,id);s.executeUpdate();}}
    private long transaction(Connection c,String type,Long source,Long dest,BigDecimal amount,String desc,String merchant,String category)throws SQLException{return transaction(c,type,source,dest,amount,desc,merchant,category,referenceGenerator.nextReference());}
    private long transaction(Connection c,String type,Long source,Long dest,BigDecimal amount,String desc,String merchant,String category,String ref)throws SQLException{try(PreparedStatement s=c.prepareStatement("INSERT INTO transactions(transaction_reference,transaction_type,source_account_id,destination_account_id,amount,status,description,merchant_name,spending_category) VALUES (?,?,?,?,?,'SUCCESS',?,?,?)",Statement.RETURN_GENERATED_KEYS)){s.setString(1,ref);s.setString(2,type);if(source==null)s.setNull(3,Types.BIGINT);else s.setLong(3,source);if(dest==null)s.setNull(4,Types.BIGINT);else s.setLong(4,dest);s.setBigDecimal(5,amount);s.setString(6,desc);s.setString(7,merchant);s.setString(8,category);s.executeUpdate();try(ResultSet k=s.getGeneratedKeys()){k.next();return k.getLong(1);}}}
    private void entry(Connection c,long tx,long account,String type,BigDecimal amount,BigDecimal balance)throws SQLException{try(PreparedStatement s=c.prepareStatement("INSERT INTO transaction_entries(transaction_id,account_id,entry_type,amount,balance_after) VALUES (?,?,?,?,?)")){s.setLong(1,tx);s.setLong(2,account);s.setString(3,type);s.setBigDecimal(4,amount);s.setBigDecimal(5,balance);s.executeUpdate();}}
    private List<Map<String,Object>> rows(String sql,Object... args)throws SQLException{try(Connection c=database.dataSource().getConnection();PreparedStatement s=c.prepareStatement(sql)){for(int i=0;i<args.length;i++)s.setObject(i+1,args[i]);try(ResultSet r=s.executeQuery()){List<Map<String,Object>> list=new ArrayList<>();ResultSetMetaData md=r.getMetaData();while(r.next()){Map<String,Object> row=new LinkedHashMap<>();for(int i=1;i<=md.getColumnCount();i++)row.put(md.getColumnLabel(i),r.getObject(i));list.add(row);}return list;}}}
    private long scalarLong(String sql,long id)throws SQLException{try(Connection c=database.dataSource().getConnection();PreparedStatement s=c.prepareStatement(sql)){s.setLong(1,id);try(ResultSet r=s.executeQuery()){return r.next()?r.getLong(1):0;}}}
    private long rate(Connection c,String category)throws SQLException{try(PreparedStatement s=c.prepareStatement("SELECT points_per_hundred FROM reward_rules WHERE category=? AND is_active=true")){s.setString(1,category==null?"OTHER":category.toUpperCase());try(ResultSet r=s.executeQuery()){return r.next()?r.getLong(1):1;}}}
    private static void owned(AccountSnapshot account,long customer){if(account.customerId()!=customer)throw new SecurityException("You cannot operate this account.");}
}
